import {
  ArrowUpRight,
  BriefcaseBusiness,
  Clock3,
  Eye,
  FileText,
  MailOpen,
  MessageSquare,
  MessageSquareQuote,
  RotateCcw,
  SearchX,
  Undo2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import {
  listMySentInvitationsApi,
  previewMySentInvitationCvApi,
  revokeJobInvitationApi,
} from '@/apis/recruiter-sourcing.api'
import { ErrorState, ListSkeleton, Pager, StateMessage } from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'
import { MagicCard } from '@/components/ui/magic-card'
import { NumberTicker } from '@/components/ui/number-ticker'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import {
  JOB_INVITATION_STATUS_LABEL,
  JOB_INVITATION_STATUS_TONE,
} from '@/features/candidate-invitations/utils'
import { cn } from '@/lib/utils'
import { subscribeRealtimeEvent } from '@/socket/realtime-subscriptions'
import {
  JOB_INVITATION_STATUS,
  REALTIME_EVENT,
  SOCKET_LIFECYCLE_EVENT,
} from '@/utils/constant'

import useListSearch, { toListQuery, useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import {
  INVITATION_INVALIDATION_LABEL,
  INVITATION_STATUS_OPTIONS,
  formatMoment,
  toRecruiterErrorMessage,
} from '../utils'
import ConfirmDialog from './ConfirmDialog'
import InvitedCvPreviewDialog from './InvitedCvPreviewDialog'
import JobFilterCombobox from './JobFilterCombobox'
import { Avatar, FilterBar, SearchInput } from './Panel'

const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Gửi mới nhất' },
  { value: 'createdAt', label: 'Gửi cũ nhất' },
  { value: '-sentAt', label: 'Thời điểm gửi (mới → cũ)' },
  { value: 'sentAt', label: 'Thời điểm gửi (cũ → mới)' },
]

const SEARCH_SPEC = Object.freeze({
  q: 'text',
  jobId: 'id',
  status: ['', ...INVITATION_STATUS_OPTIONS],
  sort: SORT_OPTIONS.map((option) => option.value),
})

const LEFT_ACCENT_BY_STATUS = Object.freeze({
  [JOB_INVITATION_STATUS.PENDING]: 'border-l-amber-500',
  [JOB_INVITATION_STATUS.ACCEPTED]: 'border-l-emerald-500',
  [JOB_INVITATION_STATUS.REJECTED]: 'border-l-rose-500',
  [JOB_INVITATION_STATUS.REVOKED]: 'border-l-slate-400',
  [JOB_INVITATION_STATUS.EXPIRED]: 'border-l-slate-400',
  [JOB_INVITATION_STATUS.INVALIDATED]: 'border-l-slate-400',
})

function resolveAcceptedApplicationHref(invitation, primaryScope) {
  const jobId = encodeURIComponent(invitation.jobId)
  if (primaryScope) {
    return invitation.applicationId
      ? `/recruiter/jobs/${jobId}/applications/${encodeURIComponent(invitation.applicationId)}`
      : `/recruiter/jobs/${jobId}?tab=applications`
  }
  if (invitation.applicationId) {
    if (invitation.isAssignedToViewer !== false) {
      return `/recruiter/my-applications/${encodeURIComponent(invitation.applicationId)}`
    }
    if (invitation.isCurrentPrimary) {
      return `/recruiter/jobs/${jobId}/applications/${encodeURIComponent(invitation.applicationId)}`
    }
    return null
  }
  return `/recruiter/my-applications?jobId=${jobId}`
}

function SentInvitationCard({
  invitation,
  showJobLink = true,
  primaryScope = false,
  highlighted = false,
  onPreviewCv,
  onRevoke,
}) {
  const accent = LEFT_ACCENT_BY_STATUS[invitation.status] ?? 'border-l-primary'
  const statusLabel = JOB_INVITATION_STATUS_LABEL[invitation.status] ?? invitation.status
  const invalidationLabel = invitation.invalidationReason
    ? (INVITATION_INVALIDATION_LABEL[invitation.invalidationReason] ??
      invitation.invalidationReason)
    : null
  const acceptedHref =
    invitation.status === JOB_INVITATION_STATUS.ACCEPTED
      ? resolveAcceptedApplicationHref(invitation, primaryScope)
      : null
  const canMessageCandidate =
    invitation.status === JOB_INVITATION_STATUS.ACCEPTED &&
    Boolean(invitation.applicationId) &&
    !primaryScope &&
    invitation.isAssignedToViewer !== false

  return (
    <MagicCard
      as="li"
      className={cn(
        'border-l-4 p-4 shadow-xs transition-all hover:border-primary/45 hover:shadow-md sm:p-5',
        accent,
        highlighted && 'border-primary/60 ring-2 ring-primary/25',
      )}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <Avatar className="size-10" person={invitation.candidate} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold tracking-tight text-foreground break-words">
                  {invitation.candidate?.fullName ?? 'Ứng viên'}
                </h3>
                <span
                  className={cn(
                    'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
                    JOB_INVITATION_STATUS_TONE[invitation.status],
                  )}
                >
                  {statusLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-md border bg-secondary/45 px-2 py-0.5 font-medium text-foreground/90">
                  <FileText aria-hidden="true" className="size-3 shrink-0 text-violet-600" />
                  CV: {invitation.invitedCvSnapshot?.name ?? 'Không rõ'}
                </span>

                {showJobLink && invitation.job && (
                  <Link
                    className="inline-flex max-w-80 items-center gap-1 rounded-md border border-primary/20 bg-primary/6 px-2 py-0.5 font-medium text-primary transition-colors outline-none hover:border-primary/45 hover:bg-primary/12 focus-visible:ring-2 focus-visible:ring-ring"
                    to={`/recruiter/jobs/${encodeURIComponent(invitation.jobId)}`}
                  >
                    <BriefcaseBusiness aria-hidden="true" className="size-3 shrink-0" />
                    <span className="truncate">{invitation.job.title}</span>
                    <ArrowUpRight aria-hidden="true" className="size-3 shrink-0" />
                  </Link>
                )}

                {invitation.sender?.fullName && (
                  <span>Người gửi: {invitation.sender.fullName}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {onPreviewCv ? (
              <Button
                onClick={() => onPreviewCv(invitation)}
                size="sm"
                type="button"
                variant="outline"
              >
                <Eye aria-hidden="true" className="size-3.5" />
                Xem CV đã mời
              </Button>
            ) : null}

            {canMessageCandidate ? (
              <Button asChild size="sm" variant="outline">
                <Link
                  to={`/recruiter/messages?application=${encodeURIComponent(invitation.applicationId)}`}
                >
                  <MessageSquare aria-hidden="true" className="size-3.5" />
                  Nhắn tin
                </Link>
              </Button>
            ) : null}

            {invitation.status === JOB_INVITATION_STATUS.ACCEPTED &&
              (acceptedHref ? (
                <Button asChild size="sm">
                  <Link to={acceptedHref}>
                    Xem hồ sơ
                    <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  </Link>
                </Button>
              ) : (
                <span className="rounded-md border bg-secondary/60 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  Đã chuyển người phụ trách
                </span>
              ))}

            {invitation.canRevoke && onRevoke ? (
              <Button
                className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onRevoke(invitation)}
                size="sm"
                type="button"
                variant="outline"
              >
                <Undo2 aria-hidden="true" className="size-3.5" />
                Thu hồi
              </Button>
            ) : null}
          </div>
        </div>

        {invitation.greetingMessage ? (
          <div className="rounded-xl border border-border/80 bg-secondary/35 px-3.5 py-2.5 text-sm text-foreground/90">
            <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
              <MessageSquareQuote aria-hidden="true" className="size-3.5 text-primary" />
              Lời chào đã gửi
            </span>
            <p className="whitespace-pre-wrap break-words">“{invitation.greetingMessage}”</p>
          </div>
        ) : null}

        {invalidationLabel ? (
          <p className="rounded-lg border border-border/80 bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            Lý do mất hiệu lực: <span className="font-medium text-foreground">{invalidationLabel}</span>
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border/70 pt-2.5 text-xs text-muted-foreground tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Clock3 aria-hidden="true" className="size-3.5" />
            Gửi lúc: {formatMoment(invitation.sentAt)}
          </span>
          <span>Hết hạn: {formatMoment(invitation.expiresAt)}</span>
          {invitation.acceptedAt && (
            <span className="font-medium text-emerald-700">
              Chấp nhận: {formatMoment(invitation.acceptedAt)}
            </span>
          )}
          {invitation.rejectedAt && (
            <span className="font-medium text-rose-700">
              Từ chối: {formatMoment(invitation.rejectedAt)}
            </span>
          )}
          {invitation.revokedAt && (
            <span>Thu hồi: {formatMoment(invitation.revokedAt)}</span>
          )}
        </div>
      </div>
    </MagicCard>
  )
}

function SentInvitationsList({ fixedJobId = null }) {
  const [searchParams] = useSearchParams()
  const highlightedInvitationId = searchParams.get('invitationId') ?? ''
  const { search, setFilters, setPage, reset } = useListSearch(SEARCH_SPEC)
  const keyword = useDebouncedValue(search.q)
  const effectiveJobId = fixedJobId || search.jobId

  const query = useMemo(
    () =>
      toListQuery({
        ...search,
        q: keyword,
        jobId: effectiveJobId,
      }),
    [search, keyword, effectiveJobId],
  )

  const { data, loading, error, reload } = useResource(listMySentInvitationsApi, query)
  const [revoking, setRevoking] = useState(null)
  const [previewTarget, setPreviewTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const hasFilters = Boolean(
    search.q || search.status || (!fixedJobId && search.jobId),
  )

  const previewInvitationId = previewTarget?.id ?? ''
  const loadPreviewPdf = useCallback(
    () => previewMySentInvitationCvApi(previewInvitationId),
    [previewInvitationId],
  )

  useEffect(() => {
    const offNotification = subscribeRealtimeEvent(REALTIME_EVENT.NOTIFICATION, (payload) => {
      if (payload?.notification?.jobInvitationId) reload()
    })
    const offConnect = subscribeRealtimeEvent(SOCKET_LIFECYCLE_EVENT.CONNECT, reload)
    return () => {
      offNotification()
      offConnect()
    }
  }, [reload])

  const fallbackJobs = useMemo(() => {
    const byId = new Map()
    for (const invitation of data?.invitations ?? []) {
      if (invitation.jobId && invitation.job && !byId.has(invitation.jobId)) {
        byId.set(invitation.jobId, invitation.job)
      }
    }
    return [...byId.values()]
  }, [data?.invitations])

  const revoke = async () => {
    setBusy(true)
    try {
      await revokeJobInvitationApi(revoking.jobId, revoking.id)
      toast.success('Đã thu hồi lời mời.')
    } catch (revokeError) {
      toast.error(toRecruiterErrorMessage(revokeError))
    } finally {
      reload()
      setBusy(false)
      setRevoking(null)
    }
  }

  let body
  if (loading) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <ListSkeleton label="Đang tải lời mời đã gửi" />
      </div>
    )
  } else if (error) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <ErrorState error={error} onRetry={reload} />
      </div>
    )
  } else if (data.invitations.length === 0) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <StateMessage
          action={
            hasFilters ? (
              <Button onClick={reset} size="sm" type="button" variant="outline">
                Xóa bộ lọc
              </Button>
            ) : null
          }
          description={
            hasFilters
              ? 'Không có lời mời đã gửi nào khớp với bộ lọc hiện tại.'
              : fixedJobId
                ? 'Bạn chưa gửi lời mời ứng tuyển nào cho Job này.'
                : 'Các lời mời ứng tuyển bạn đã gửi từ mục Săn ứng viên sẽ xuất hiện tại đây.'
          }
          icon={hasFilters ? SearchX : MailOpen}
          title={hasFilters ? 'Không có kết quả' : 'Chưa gửi lời mời nào'}
        />
      </div>
    )
  } else {
    body = (
      <>
        <ul aria-label="Danh sách lời mời đã gửi" className="space-y-3">
          {data.invitations.map((invitation) => (
            <SentInvitationCard
              highlighted={highlightedInvitationId === invitation.id}
              invitation={invitation}
              key={invitation.id}
              onPreviewCv={setPreviewTarget}
              onRevoke={setRevoking}
              showJobLink={!fixedJobId}
            />
          ))}
        </ul>
        {data.pagination?.totalPages > 1 && (
          <div className="overflow-hidden rounded-xl border bg-card [&>div]:border-t-0">
            <Pager onPageChange={setPage} pagination={data.pagination} unit="lời mời" />
          </div>
        )}
      </>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3 shadow-2xs">
        <p className="text-sm font-medium text-muted-foreground tabular-nums" role="status">
          {data?.pagination ? (
            <>
              Tổng cộng{' '}
              <NumberTicker
                className="font-bold text-foreground"
                value={data.pagination.total}
              />{' '}
              lời mời bạn đã gửi
            </>
          ) : (
            'Đang tải danh sách lời mời đã gửi…'
          )}
        </p>
        {hasFilters && (
          <Button
            className="h-8 px-2.5 text-xs"
            onClick={reset}
            size="sm"
            type="button"
            variant="ghost"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Đặt lại bộ lọc
          </Button>
        )}
      </div>

      <FilterBar className="space-y-3" stacked>
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <SearchInput
            label={
              fixedJobId
                ? 'Tìm theo tên ứng viên hoặc tên CV'
                : 'Tìm theo tên ứng viên, tên Job hoặc CV'
            }
            onChange={(q) => setFilters({ q })}
            value={search.q}
          />
          <div className="grid gap-2.5 sm:grid-cols-2 lg:flex lg:items-center">
            {!fixedJobId && (
              <JobFilterCombobox
                className="lg:w-64"
                fallbackJobs={fallbackJobs}
                onChange={(jobId) => setFilters({ jobId })}
                value={search.jobId}
              />
            )}
            <SelectDropdown
              ariaLabel="Sắp xếp"
              className="lg:w-52"
              onChange={(sort) => setFilters({ sort })}
              options={SORT_OPTIONS}
              value={search.sort}
            />
          </div>
        </div>

        <div
          aria-label="Lọc nhanh trạng thái lời mời"
          className="flex flex-wrap items-center gap-1.5 border-t pt-2.5"
          role="toolbar"
        >
          <button
            aria-pressed={!search.status}
            className={cn(
              'inline-flex h-8 items-center rounded-full px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
              !search.status
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'bg-secondary/75 text-muted-foreground hover:bg-secondary hover:text-foreground',
            )}
            onClick={() => setFilters({ status: '' })}
            type="button"
          >
            Mọi trạng thái
          </button>
          {INVITATION_STATUS_OPTIONS.map((status) => {
            const active = search.status === status
            return (
              <button
                aria-pressed={active}
                className={cn(
                  'inline-flex h-8 items-center rounded-full px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'bg-secondary/75 text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
                key={status}
                onClick={() => setFilters({ status: active ? '' : status })}
                type="button"
              >
                {JOB_INVITATION_STATUS_LABEL[status] ?? status}
              </button>
            )
          })}
        </div>
      </FilterBar>

      {body}

      <ConfirmDialog
        busy={busy}
        confirmLabel="Thu hồi"
        description="Ứng viên sẽ không thể chấp nhận hay từ chối lời mời này nữa."
        destructive
        onCancel={() => setRevoking(null)}
        onConfirm={revoke}
        open={Boolean(revoking)}
        title="Thu hồi lời mời?"
      />

      {previewTarget ? (
        <InvitedCvPreviewDialog
          loadPdf={loadPreviewPdf}
          onClose={() => setPreviewTarget(null)}
          subtitle={
            [previewTarget.candidate?.fullName, previewTarget.job?.title]
              .filter(Boolean)
              .join(' · ')
          }
          title={previewTarget.invitedCvSnapshot?.name ?? 'CV đã mời'}
        />
      ) : null}
    </div>
  )
}

export { SentInvitationCard }
export default SentInvitationsList
