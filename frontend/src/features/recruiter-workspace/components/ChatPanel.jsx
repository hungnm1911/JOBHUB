import {
  ArrowDown,
  ArrowLeft,
  ChevronRight,
  CircleX,
  LoaderCircle,
  MessageSquare,
  MoreHorizontal,
  RotateCw,
  Search,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { APPLICATION_STATUS_LABEL } from '@/features/candidate-dashboard/utils'
import DateSeparator from '@/features/candidate-messages/components/DateSeparator'
import MessageBubble from '@/features/candidate-messages/components/MessageBubble'
import MessageComposer from '@/features/candidate-messages/components/MessageComposer'
import {
  CONVERSATION_MODE,
  CONVERSATION_MODE_LABEL,
  buildMessageTimeline,
} from '@/features/candidate-messages/utils'
import { selectAuthenticatedUser } from '@/features/authentication/slice'
import { cn } from '@/lib/utils'
import { useAppSelector } from '@/store/hooks'

import { useDebouncedValue } from '../hooks/useListSearch'
import useRecruiterConversation from '../hooks/useRecruiterConversation'
import { toRecruiterErrorMessage } from '../utils'
import { Avatar } from './Panel'

const READ_ONLY_MODE_HINT = Object.freeze({
  [CONVERSATION_MODE.PAUSED_UNASSIGNED]:
    'Cuộc trò chuyện tạm dừng vì hồ sơ chưa được phân công. Bạn chỉ có thể xem lịch sử tin nhắn.',
  [CONVERSATION_MODE.READ_ONLY]: 'Hồ sơ đã kết thúc. Bạn chỉ có thể xem lịch sử tin nhắn.',
  [CONVERSATION_MODE.FROZEN_COMPANY]:
    'Doanh nghiệp đang tạm khóa. Bạn chỉ có thể xem lịch sử tin nhắn.',
  [CONVERSATION_MODE.ELIGIBILITY_LOSS_WINDOW]:
    'Quyền nhắn tin đang tạm khóa do điều kiện xử lý đã thay đổi.',
  [CONVERSATION_MODE.NOT_CREATED]:
    'Hội thoại chưa được mở. Hệ thống mở hội thoại khi hồ sơ được phân công xử lý.',
})

function ChatPanel({
  applicationId,
  candidate = null,
  job = null,
  applicationStatus = null,
  embedded = false,
  autoFocus = false,
  onBack = null,
  onConversationUpdated = null,
  className,
}) {
  const user = useAppSelector(selectAuthenticatedUser)
  const [searchOpen, setSearchOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [draft, setDraft] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [showJumpToLatest, setShowJumpToLatest] = useState(false)

  const q = useDebouncedValue(keyword.trim())
  const chat = useRecruiterConversation(applicationId, q)

  const listRef = useRef(null)
  const menuRef = useRef(null)
  const searchInputRef = useRef(null)
  const nearBottomRef = useRef(true)

  const timeline = useMemo(
    () => buildMessageTimeline(chat.messages, user?.id),
    [chat.messages, user?.id],
  )
  const lastId = chat.messages.at(-1)?.id

  // Follow new messages when near bottom; loading older messages keeps reading position.
  useEffect(() => {
    if (!listRef.current || !nearBottomRef.current || chat.loading) {
      return undefined
    }
    const node = listRef.current
    const scrollToBottom = () => {
      node.scrollTop = node.scrollHeight
    }
    scrollToBottom()
    const frame = requestAnimationFrame(() => {
      scrollToBottom()
      setShowJumpToLatest(false)
    })
    return () => cancelAnimationFrame(frame)
  }, [applicationId, lastId, chat.loading])

  useEffect(() => {
    if (!onConversationUpdated || chat.loading || !applicationId || q) {
      return
    }
    onConversationUpdated({
      applicationId,
      lastMessage: chat.messages.at(-1) ?? null,
      mode: chat.mode,
      authority: chat.authority,
      missing: chat.missing,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional list preview sync
  }, [chat.loading, applicationId, lastId, chat.mode, chat.authority, chat.missing, q])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onPointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [menuOpen])

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])

  const handleScroll = () => {
    const node = listRef.current
    if (!node) return
    const distance = node.scrollHeight - node.scrollTop - node.clientHeight
    const nearBottom = distance < 96
    nearBottomRef.current = nearBottom
    setShowJumpToLatest(!nearBottom && chat.messages.length > 0)
  }

  const jumpToLatest = () => {
    const node = listRef.current
    if (!node) return
    node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
    nearBottomRef.current = true
    setShowJumpToLatest(false)
  }

  const send = async () => {
    try {
      nearBottomRef.current = true
      await chat.send(draft.trim())
      setDraft('')
    } catch (error) {
      toast.error(toRecruiterErrorMessage(error, 'Không gửi được tin nhắn.'))
    }
  }

  if (!applicationId) {
    return (
      <div className="flex h-full min-h-0 flex-1 items-center justify-center bg-muted/20 p-6">
        <div className="flex max-w-md flex-col items-center gap-3 rounded-2xl border bg-card px-8 py-9 text-center shadow-sm">
          <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <MessageSquare aria-hidden="true" className="size-6" />
          </span>
          <p className="text-lg font-bold tracking-tight">Chọn hội thoại</p>
          <p className="text-sm text-muted-foreground">
            Chọn một hội thoại ở danh sách bên trái để xem và gửi tin nhắn cho ứng viên.
          </p>
        </div>
      </div>
    )
  }

  const canSend = chat.authority?.canSendNormal === true
  const mode = chat.mode ?? (chat.missing ? CONVERSATION_MODE.NOT_CREATED : null)
  const modeLabel = mode ? CONVERSATION_MODE_LABEL[mode] : null
  const showModeBadge = mode && mode !== CONVERSATION_MODE.ACTIVE
  const statusLabel = applicationStatus
    ? (APPLICATION_STATUS_LABEL[applicationStatus] ?? applicationStatus)
    : null
  const jobId = job?.id ?? null

  const readOnlyHint = chat.missing
    ? READ_ONLY_MODE_HINT[CONVERSATION_MODE.NOT_CREATED]
    : !chat.loading && !chat.error && chat.authority && !canSend
      ? READ_ONLY_MODE_HINT[mode] ||
        (modeLabel
          ? `${modeLabel}. Bạn chỉ có thể xem lịch sử tin nhắn.`
          : 'Hiện bạn chỉ có thể xem hội thoại, chưa gửi thêm tin nhắn.')
      : !chat.loading && !chat.error && !chat.missing && !chat.authority
        ? 'Không xác định được quyền gửi tin. Thử tải lại hội thoại.'
        : null

  const isForbidden = chat.error?.status === 403
  const showSearchBar = searchOpen || Boolean(keyword)

  return (
    <section
      aria-label="Trò chuyện với ứng viên"
      className={cn(
        'relative flex h-full min-h-0 min-w-0 flex-1 flex-col bg-background',
        className,
      )}
    >
      <header className="shrink-0 border-b bg-card px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2.5">
          {onBack ? (
            <Button
              aria-label="Quay lại danh sách"
              className="size-8 shrink-0 lg:hidden"
              onClick={onBack}
              size="icon"
              type="button"
              variant="ghost"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </Button>
          ) : null}

          <Avatar className="size-9" person={candidate} />

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="truncate text-sm font-semibold tracking-tight">
                {candidate?.fullName || 'Ứng viên'}
              </h2>
              {statusLabel ? (
                <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">
                  {statusLabel}
                </span>
              ) : null}
              {showModeBadge ? (
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {modeLabel}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {job?.title || 'Hội thoại ứng tuyển'}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              aria-expanded={showSearchBar}
              aria-label="Tìm trong hội thoại"
              className={cn('size-8', showSearchBar && 'border-primary/40 bg-primary/10 text-primary')}
              onClick={() => {
                if (showSearchBar) {
                  setKeyword('')
                  setSearchOpen(false)
                } else {
                  setSearchOpen(true)
                }
              }}
              size="icon"
              title="Tìm trong hội thoại"
              type="button"
              variant="outline"
            >
              <Search aria-hidden="true" className="size-3.5" />
            </Button>

            <div className="relative" ref={menuRef}>
              <Button
                aria-expanded={menuOpen}
                aria-haspopup="true"
                aria-label="Thêm thao tác"
                className="size-8"
                onClick={() => setMenuOpen((current) => !current)}
                size="icon"
                type="button"
                variant="outline"
              >
                <MoreHorizontal aria-hidden="true" className="size-4" />
              </Button>
              {menuOpen ? (
                <div className="absolute top-full right-0 z-50 mt-1.5 w-52 overflow-hidden rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg ring-1 ring-border/40">
                  {embedded ? (
                    <Link
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors hover:bg-secondary/80 sm:text-sm"
                      onClick={() => setMenuOpen(false)}
                      to={`/recruiter/messages?application=${encodeURIComponent(applicationId)}`}
                    >
                      Mở trong Tin nhắn
                      <ChevronRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
                    </Link>
                  ) : (
                    <Link
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors hover:bg-secondary/80 sm:text-sm"
                      onClick={() => setMenuOpen(false)}
                      to={`/recruiter/my-applications/${encodeURIComponent(applicationId)}`}
                    >
                      Chi tiết hồ sơ
                      <ChevronRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
                    </Link>
                  )}
                  {jobId ? (
                    <Link
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors hover:bg-secondary/80 sm:text-sm"
                      onClick={() => setMenuOpen(false)}
                      to={`/recruiter/jobs/${encodeURIComponent(jobId)}`}
                    >
                      Xem chi tiết Job
                      <ChevronRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {showSearchBar ? (
          <div className="mt-2 flex items-center gap-1.5">
            <label className="relative flex-1">
              <span className="sr-only">Tìm tin nhắn trong hội thoại</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <input
                className="h-8 w-full rounded-lg border-0 bg-secondary/80 pr-8 pl-8 text-xs outline-none transition-shadow placeholder:text-muted-foreground focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-ring sm:text-[13px]"
                maxLength={200}
                onChange={(event) => setKeyword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setKeyword('')
                    setSearchOpen(false)
                  }
                }}
                placeholder="Tìm nội dung tin nhắn…"
                ref={searchInputRef}
                value={keyword}
              />
              {keyword ? (
                <button
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-background/80 hover:text-foreground"
                  onClick={() => setKeyword('')}
                  type="button"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              ) : null}
            </label>
          </div>
        ) : null}
      </header>

      <div className="relative min-h-0 flex-1">
        <div
          className="absolute inset-0 overflow-y-auto bg-[linear-gradient(180deg,color-mix(in_oklch,var(--muted)_35%,transparent),transparent_180px)]"
          onScroll={handleScroll}
          ref={listRef}
        >
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-end py-2.5">
            {chat.loading ? (
              <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                Đang tải hội thoại…
              </div>
            ) : null}

            {!chat.loading && chat.error ? (
              <div className="flex flex-1 items-center justify-center p-4">
                <div className="flex max-w-md flex-col items-center gap-3 rounded-2xl border bg-card px-6 py-7 text-center shadow-sm">
                  <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                    <CircleX aria-hidden="true" className="size-6" />
                  </span>
                  <p className="text-base font-semibold">Không tải được tin nhắn</p>
                  <p className="text-sm text-muted-foreground">
                    {isForbidden
                      ? 'Chỉ người đang (hoặc cuối cùng) xử lý hồ sơ xem được hội thoại này.'
                      : toRecruiterErrorMessage(chat.error, 'Không tải được hội thoại.')}
                  </p>
                  {!isForbidden ? (
                    <Button onClick={chat.reload} size="sm" type="button" variant="outline">
                      <RotateCw aria-hidden="true" className="size-4" />
                      Thử lại
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {!chat.loading && !chat.error && chat.missing ? (
              <div className="flex flex-1 items-center justify-center px-6">
                <div className="max-w-md rounded-2xl border bg-card px-5 py-6 text-center shadow-sm">
                  <MessageSquare
                    aria-hidden="true"
                    className="mx-auto size-8 text-muted-foreground"
                  />
                  <p className="mt-3 text-sm font-medium">Hội thoại chưa được mở</p>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Hệ thống tạo hội thoại khi hồ sơ được phân công xử lý.
                  </p>
                </div>
              </div>
            ) : null}

            {!chat.loading && !chat.error && !chat.missing && chat.messages.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-6">
                <div className="max-w-md rounded-2xl border bg-card px-5 py-6 text-center shadow-sm">
                  <MessageSquare aria-hidden="true" className="mx-auto size-8 text-primary" />
                  <p className="mt-3 text-sm font-medium">
                    {q ? 'Không tìm thấy tin nhắn' : 'Chưa có tin nhắn'}
                  </p>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {q
                      ? `Không có tin nhắn nào khớp từ khóa “${q}”.`
                      : canSend
                        ? 'Hãy gửi lời chào để bắt đầu trao đổi với ứng viên.'
                        : 'Chưa có nội dung trong hội thoại này.'}
                  </p>
                </div>
              </div>
            ) : null}

            {!chat.loading && !chat.error && !chat.missing && chat.messages.length > 0 ? (
              <ul className="mt-auto pb-2">
                {chat.hasOlder ? (
                  <li className="flex justify-center pb-2.5">
                    <Button
                      className="rounded-full text-xs"
                      disabled={chat.loadingOlder}
                      onClick={() => {
                        nearBottomRef.current = false
                        chat.loadOlder().catch(() => toast.error('Không tải được tin cũ hơn.'))
                      }}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {chat.loadingOlder ? (
                        <>
                          <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
                          Đang tải…
                        </>
                      ) : (
                        'Tải tin cũ hơn'
                      )}
                    </Button>
                  </li>
                ) : null}
                {timeline.map((item) => {
                  if (item.kind === 'separator') {
                    return <DateSeparator key={item.id} label={item.label} />
                  }
                  return (
                    <MessageBubble
                      key={item.id}
                      message={item.message}
                      recruiterAvatarUrl={candidate?.avatarUrl}
                      recruiterName={candidate?.fullName ?? 'Ứng viên'}
                      showAvatar={item.showAvatar}
                      showSenderMeta={item.showSenderMeta}
                      side={item.side}
                      tightTop={item.tightTop}
                    />
                  )
                })}
              </ul>
            ) : null}
          </div>
        </div>

        {showJumpToLatest ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <Button
              className="pointer-events-auto rounded-full shadow-md"
              onClick={jumpToLatest}
              size="sm"
              type="button"
              variant="secondary"
            >
              <ArrowDown aria-hidden="true" className="size-4" />
              Tin mới nhất
            </Button>
          </div>
        ) : null}
      </div>

      {chat.loading ? (
        <div className="shrink-0 border-t bg-card px-3 py-2.5 text-xs text-muted-foreground sm:px-4">
          Đang kiểm tra quyền gửi tin…
        </div>
      ) : canSend ? (
        <MessageComposer
          autoFocus={autoFocus}
          focusKey={applicationId}
          onChange={setDraft}
          onSend={send}
          sending={chat.sending}
          value={draft}
        />
      ) : (
        <MessageComposer
          onChange={setDraft}
          onSend={send}
          readOnlyHint={readOnlyHint}
          value={draft}
        />
      )}
    </section>
  )
}

export default ChatPanel
