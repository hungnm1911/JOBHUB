import {
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  CircleX,
  LoaderCircle,
  Lock,
  MessageSquare,
  RotateCw,
  Search,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { getMyApplicationApi, listMyConversationsApi } from '@/apis/recruiter-application.api'
import CenteredState from '@/components/common/CenteredState'
import { Button } from '@/components/ui/button'
import {
  CONVERSATION_MODE,
  CONVERSATION_MODE_LABEL,
  formatConversationListTime,
} from '@/features/candidate-messages/utils'
import { cn } from '@/lib/utils'
import { subscribeRealtimeEvent } from '@/socket/realtime-subscriptions'
import { REALTIME_EVENT, SOCKET_LIFECYCLE_EVENT } from '@/utils/constant'

import useListSearch, { toListQuery, useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { toRecruiterErrorMessage } from '../utils'
import ChatPanel from './ChatPanel'
import JobFilterCombobox from './JobFilterCombobox'
import { Avatar } from './Panel'

const MODES = [
  CONVERSATION_MODE.ACTIVE,
  CONVERSATION_MODE.READ_ONLY,
  CONVERSATION_MODE.FROZEN_COMPANY,
]

const MODE_FILTERS = Object.freeze([
  { value: '', label: 'Tất cả', title: 'Tất cả hội thoại' },
  { value: CONVERSATION_MODE.ACTIVE, label: 'Có chat', title: 'Có thể nhắn tin' },
  { value: CONVERSATION_MODE.READ_ONLY, label: 'Chỉ xem', title: 'Chỉ xem (hồ sơ đã kết thúc)' },
  {
    value: CONVERSATION_MODE.FROZEN_COMPANY,
    label: 'Tạm khóa',
    title: 'Tạm khóa do doanh nghiệp',
  },
])

const SORT_OPTIONS = ['-lastMessageAt', 'lastMessageAt', '-createdAt', 'createdAt']

const SEARCH_SPEC = Object.freeze({
  q: 'text',
  jobId: 'id',
  mode: ['', ...MODES],
  sort: SORT_OPTIONS,
})

const loadSelectedApplicationOrNull = (applicationId) =>
  applicationId
    ? getMyApplicationApi(applicationId)
        .then((res) => res?.application ?? null)
        .catch(() => null)
    : Promise.resolve(null)

function RecruiterConversationListItem({ item, selected, onSelect }) {
  const candidate = item.candidate
  const title = candidate?.fullName || 'Ứng viên'
  const subtitle = item.job?.title || null
  const preview = item.lastMessage?.content?.trim() || 'Chưa có tin nhắn'
  const timeLabel = formatConversationListTime(item.lastMessageAt)
  const locked = item.authority?.canSendNormal !== true || item.mode !== CONVERSATION_MODE.ACTIVE
  const modeLabel = CONVERSATION_MODE_LABEL[item.mode] ?? item.mode

  return (
    <button
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'group flex w-full items-start gap-2.5 rounded-xl border px-2.5 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-primary/40 bg-primary/10 ring-1 ring-primary/25'
          : 'border-border/80 bg-background/60 hover:border-primary/35 hover:bg-card',
      )}
      onClick={() => onSelect(item.applicationId)}
      type="button"
    >
      <Avatar className="size-9" person={candidate} />

      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="truncate text-[13px] font-semibold text-foreground">{title}</span>
          {timeLabel ? (
            <span className="shrink-0 pt-0.5 text-[10px] text-muted-foreground tabular-nums">
              {timeLabel}
            </span>
          ) : null}
        </span>

        {subtitle ? (
          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
            {subtitle}
          </span>
        ) : null}

        <span className="mt-1 flex items-center gap-1.5">
          {locked ? (
            <Lock aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
          ) : null}
          <span
            className={cn(
              'truncate text-xs',
              selected ? 'text-foreground/80' : 'text-muted-foreground',
            )}
          >
            {preview}
          </span>
        </span>

        {item.mode && item.mode !== CONVERSATION_MODE.ACTIVE ? (
          <span className="mt-1 inline-flex rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">
            {modeLabel}
          </span>
        ) : null}
      </span>
    </button>
  )
}

function ConversationInbox() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedApplicationId =
    searchParams.get('application') || searchParams.get('applicationId') || null

  const { search, setFilters, setPage, reset } = useListSearch(SEARCH_SPEC)
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(requestedApplicationId))
  const [jobFilterOpen, setJobFilterOpen] = useState(Boolean(search.jobId))
  const [livePatches, setLivePatches] = useState({})

  const keyword = useDebouncedValue(search.q)
  const query = useMemo(() => toListQuery({ ...search, q: keyword }), [search, keyword])
  const { data, loading, error, reload } = useResource(listMyConversationsApi, query)
  const hasFilters = Boolean(search.q || search.jobId || search.mode)

  useEffect(() => {
    const offs = [
      REALTIME_EVENT.MESSAGE,
      REALTIME_EVENT.CONVERSATION_STATE,
      SOCKET_LIFECYCLE_EVENT.CONNECT,
    ].map((eventName) => subscribeRealtimeEvent(eventName, reload))
    return () => offs.forEach((off) => off())
  }, [reload])

  const conversations = useMemo(() => {
    const raw = data?.conversations ?? []
    return raw.map((item) => {
      const patch = livePatches[item.applicationId]
      if (!patch) return item
      return {
        ...item,
        mode: patch.mode ?? item.mode,
        authority: patch.authority ?? item.authority,
        lastMessage: patch.lastMessage ?? item.lastMessage,
        lastMessageAt: patch.lastMessage?.createdAt ?? item.lastMessageAt,
      }
    })
  }, [data?.conversations, livePatches])

  const fallbackJobs = useMemo(() => {
    const byId = new Map()
    for (const item of conversations) {
      if (item.jobId && !byId.has(item.jobId)) {
        byId.set(item.jobId, {
          id: item.jobId,
          title: item.job?.title,
          status: item.job?.status,
        })
      }
    }
    return [...byId.values()]
  }, [conversations])

  const selectedApplicationId = useMemo(() => {
    if (requestedApplicationId) return requestedApplicationId
    return conversations[0]?.applicationId ?? null
  }, [requestedApplicationId, conversations])

  const activeConversation = useMemo(
    () => conversations.find((item) => item.applicationId === selectedApplicationId) ?? null,
    [conversations, selectedApplicationId],
  )

  // Deep-linked `?application=` not on the current page resolves Candidate/Job metadata on demand.
  const fetchedApplication = useResource(
    loadSelectedApplicationOrNull,
    selectedApplicationId && !activeConversation ? selectedApplicationId : '',
  )

  const handleSelect = (applicationId) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('applicationId')
        next.set('application', applicationId)
        return next
      },
      { replace: true },
    )
    setMobileShowChat(true)
  }

  const handleConversationUpdated = useCallback((payload) => {
    if (!payload?.applicationId) return
    setLivePatches((current) => ({
      ...current,
      [payload.applicationId]: payload,
    }))
  }, [])

  // Initial inbox-wide states match CandidateMessenger's full-canvas presentation.
  if (loading && !data && !hasFilters && !requestedApplicationId) {
    return (
      <div className="flex min-h-[min(32rem,70svh)] flex-1 items-center justify-center">
        <CenteredState
          icon={LoaderCircle}
          spinning
          title="Đang tải hộp thư…"
          tone="bg-primary/10 text-primary"
        />
      </div>
    )
  }

  if (error && !data && !hasFilters) {
    return (
      <div className="flex min-h-[min(32rem,70svh)] flex-1 items-center justify-center p-6">
        <CenteredState
          action={
            <Button onClick={reload} type="button" variant="outline">
              <RotateCw aria-hidden="true" className="size-4" />
              Thử lại
            </Button>
          }
          description={toRecruiterErrorMessage(error, 'Không tải được danh sách hội thoại.')}
          icon={CircleX}
          title="Không tải được tin nhắn"
          tone="bg-secondary text-muted-foreground"
        />
      </div>
    )
  }

  if (!loading && !error && conversations.length === 0 && !hasFilters && !requestedApplicationId) {
    return (
      <div className="flex min-h-[min(32rem,70svh)] flex-1 items-center justify-center p-6">
        <CenteredState
          action={
            <Button asChild variant="outline">
              <Link to="/recruiter/my-applications">Xem hồ sơ của tôi</Link>
            </Button>
          }
          description="Khi hồ sơ được giao cho bạn và hội thoại được mở, tin nhắn với ứng viên sẽ xuất hiện tại đây."
          icon={MessageSquare}
          title="Chưa có hội thoại"
          tone="bg-secondary text-muted-foreground"
        />
      </div>
    )
  }

  const pagination = data?.pagination
  const totalCount = pagination?.total ?? conversations.length
  const showJobCombobox = jobFilterOpen || Boolean(search.jobId)
  const selectedCandidate = activeConversation?.candidate ?? fetchedApplication.data?.candidate ?? null
  const selectedJob = activeConversation?.job ?? fetchedApplication.data?.job ?? null
  const selectedAppStatus = fetchedApplication.data?.status ?? null

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <div className="flex min-h-0 flex-1">
        <div
          className={cn(
            'min-h-0 w-full shrink-0 lg:w-[20rem] xl:w-[22rem]',
            mobileShowChat ? 'hidden lg:flex lg:flex-col' : 'flex flex-col',
          )}
        >
          <aside className="flex h-full min-h-0 w-full flex-col border-r bg-card">
            <div className="shrink-0 border-b px-3 pt-3 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MessageSquare aria-hidden="true" className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h1 className="text-sm font-semibold tracking-tight">Hội thoại</h1>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {loading
                      ? 'Đang cập nhật…'
                      : conversations.length === totalCount
                        ? `${totalCount} cuộc trao đổi`
                        : `${conversations.length}/${totalCount} đang hiển thị`}
                  </p>
                </div>
                <Button
                  aria-expanded={showJobCombobox}
                  aria-label="Lọc theo Job"
                  className={cn(
                    'size-8 shrink-0',
                    showJobCombobox && 'border-primary/40 bg-primary/10 text-primary',
                  )}
                  onClick={() => {
                    if (search.jobId) {
                      setFilters({ jobId: '' })
                      setJobFilterOpen(false)
                    } else {
                      setJobFilterOpen((current) => !current)
                    }
                  }}
                  size="icon"
                  title={search.jobId ? 'Bỏ lọc Job' : 'Lọc theo Job'}
                  type="button"
                  variant="outline"
                >
                  <BriefcaseBusiness aria-hidden="true" className="size-3.5" />
                </Button>
              </div>

              <label className="relative mt-2.5 block">
                <span className="sr-only">Tìm hội thoại</span>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  className="h-9 w-full rounded-lg border-0 bg-secondary/80 pr-9 pl-8 text-[13px] outline-none transition-shadow placeholder:text-muted-foreground focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-ring"
                  maxLength={200}
                  onChange={(event) => setFilters({ q: event.target.value })}
                  placeholder="Tìm ứng viên, việc làm…"
                  value={search.q}
                />
                {search.q ? (
                  <Button
                    aria-label="Xóa tìm kiếm"
                    className="absolute top-1/2 right-1 size-8 -translate-y-1/2"
                    onClick={() => setFilters({ q: '' })}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </Button>
                ) : null}
              </label>

              {showJobCombobox ? (
                <div className="mt-2">
                  <JobFilterCombobox
                    fallbackJobs={fallbackJobs}
                    onChange={(jobId) => setFilters({ jobId })}
                    value={search.jobId}
                  />
                </div>
              ) : null}

              <div
                aria-label="Lọc hội thoại"
                className="mt-2 flex flex-wrap items-center gap-1"
                role="toolbar"
              >
                {MODE_FILTERS.map((option) => {
                  const active = search.mode === option.value
                  return (
                    <button
                      aria-pressed={active}
                      className={cn(
                        'inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground',
                      )}
                      key={option.value || 'all'}
                      onClick={() => setFilters({ mode: option.value })}
                      title={option.title}
                      type="button"
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
              {loading && conversations.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  Đang tải hội thoại…
                </div>
              ) : error ? (
                <div className="space-y-2.5 px-3 py-8 text-center">
                  <p className="text-xs text-muted-foreground">
                    {toRecruiterErrorMessage(error, 'Không tải được danh sách hội thoại.')}
                  </p>
                  <Button onClick={reload} size="sm" type="button" variant="outline">
                    Thử lại
                  </Button>
                </div>
              ) : conversations.length === 0 ? (
                <div className="space-y-2.5 px-3 py-10 text-center">
                  <p className="text-sm text-muted-foreground">Không có hội thoại phù hợp.</p>
                  {hasFilters ? (
                    <Button onClick={reset} size="sm" type="button" variant="outline">
                      Xóa bộ lọc
                    </Button>
                  ) : null}
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {conversations.map((item) => (
                    <li key={item.id}>
                      <RecruiterConversationListItem
                        item={item}
                        onSelect={handleSelect}
                        selected={selectedApplicationId === item.applicationId}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {pagination && pagination.totalPages > 1 ? (
              <div className="flex shrink-0 items-center justify-between gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
                <span className="tabular-nums">
                  Trang {pagination.page}/{pagination.totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    aria-label="Trang trước"
                    className="size-7"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage(pagination.page - 1)}
                    size="icon"
                    type="button"
                    variant="outline"
                  >
                    <ChevronLeft aria-hidden="true" className="size-3.5" />
                  </Button>
                  <Button
                    aria-label="Trang sau"
                    className="size-7"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage(pagination.page + 1)}
                    size="icon"
                    type="button"
                    variant="outline"
                  >
                    <ChevronRight aria-hidden="true" className="size-3.5" />
                  </Button>
                </div>
              </div>
            ) : null}
          </aside>
        </div>

        <div
          className={cn(
            'min-h-0 min-w-0 flex-1',
            mobileShowChat ? 'flex' : 'hidden lg:flex',
          )}
        >
          <ChatPanel
            applicationId={selectedApplicationId}
            applicationStatus={selectedAppStatus}
            autoFocus
            candidate={selectedCandidate}
            job={selectedJob}
            key={selectedApplicationId || 'empty'}
            onBack={() => setMobileShowChat(false)}
            onConversationUpdated={handleConversationUpdated}
          />
        </div>
      </div>
    </div>
  )
}

export default ConversationInbox
