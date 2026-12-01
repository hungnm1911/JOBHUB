import { MailOpen, RotateCcw, SearchX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import {
  listJobInvitationsApi,
  previewPrimaryJobInvitationCvApi,
  revokeJobInvitationApi,
} from '@/apis/recruiter-sourcing.api'
import { ErrorState, ListSkeleton, Pager, StateMessage } from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'
import { NumberTicker } from '@/components/ui/number-ticker'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { JOB_INVITATION_STATUS_LABEL } from '@/features/candidate-invitations/utils'
import { cn } from '@/lib/utils'
import { subscribeRealtimeEvent } from '@/socket/realtime-subscriptions'
import { REALTIME_EVENT, SOCKET_LIFECYCLE_EVENT } from '@/utils/constant'

import useListSearch, { toListQuery, useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { INVITATION_STATUS_OPTIONS, toRecruiterErrorMessage } from '../utils'
import ConfirmDialog from './ConfirmDialog'
import InvitedCvPreviewDialog from './InvitedCvPreviewDialog'
import { FilterBar, SearchInput } from './Panel'
import SentInvitationsList, { SentInvitationCard } from './SentInvitationsList'

const SCOPE_TABS = Object.freeze([
  { key: 'all', label: 'Tất cả lời mời của Job' },
  { key: 'mine', label: 'Lời mời đã gửi của tôi' },
])

const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Tạo mới nhất' },
  { value: 'createdAt', label: 'Tạo cũ nhất' },
  { value: '-sentAt', label: 'Gửi mới nhất' },
  { value: 'sentAt', label: 'Gửi cũ nhất' },
]

const SEARCH_SPEC = Object.freeze({
  q: 'text',
  status: ['', ...INVITATION_STATUS_OPTIONS],
  sort: SORT_OPTIONS.map((option) => option.value),
})

const loadInvitations = ({ jobId, query }) => listJobInvitationsApi(jobId, query)

function JobInvitationsTab({ jobId }) {
  const [scope, setScope] = useState('all')
  const { search, setFilters, setPage, reset } = useListSearch(SEARCH_SPEC)
  const keyword = useDebouncedValue(search.q)
  const params = useMemo(
    () => ({ jobId, query: toListQuery({ ...search, q: keyword }) }),
    [jobId, search, keyword],
  )
  const { data, loading, error, reload } = useResource(loadInvitations, params)
  const [revoking, setRevoking] = useState(null)
  const [previewTarget, setPreviewTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const hasFilters = Boolean(search.q || search.status)

  const previewInvitationId = previewTarget?.id ?? ''
  const loadPreviewPdf = useCallback(
    () => previewPrimaryJobInvitationCvApi(jobId, previewInvitationId),
    [jobId, previewInvitationId],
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

  const revoke = async () => {
    setBusy(true)
    try {
      await revokeJobInvitationApi(jobId, revoking.id)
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
        <ListSkeleton label="Đang tải lời mời" />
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
            hasFilters ? 'Không có lời mời nào khớp.' : 'Job này chưa gửi lời mời nào.'
          }
          icon={hasFilters ? SearchX : MailOpen}
          title={hasFilters ? 'Không có kết quả' : 'Chưa có lời mời'}
        />
      </div>
    )
  } else {
    body = (
      <>
        <ul aria-label="Bảng lời mời" className="space-y-3">
          {data.invitations.map((invitation) => (
            <SentInvitationCard
              invitation={invitation}
              key={invitation.id}
              onPreviewCv={setPreviewTarget}
              onRevoke={setRevoking}
              primaryScope
              showJobLink={false}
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
      <div
        aria-label="Phạm vi lời mời"
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border bg-card p-1 shadow-2xs"
        role="tablist"
      >
        {SCOPE_TABS.map((item) => {
          const isSelected = scope === item.key
          return (
            <button
              aria-selected={isSelected}
              className={cn(
                'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm',
                isSelected
                  ? 'bg-primary text-primary-foreground shadow-2xs'
                  : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
              )}
              key={item.key}
              onClick={() => setScope(item.key)}
              role="tab"
              type="button"
            >
              {item.label}
            </button>
          )
        })}
      </div>

      {scope === 'mine' ? (
        <SentInvitationsList fixedJobId={jobId} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3 shadow-2xs">
            <p className="text-sm font-medium text-muted-foreground tabular-nums" role="status">
              {data?.pagination ? (
                <>
                  Tổng cộng{' '}
                  <NumberTicker
                    className="font-bold text-foreground"
                    value={data.pagination.total}
                  />{' '}
                  lời mời thuộc Job này
                </>
              ) : (
                'Đang tải lời mời của Job…'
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
                label="Tìm theo tên ứng viên hoặc người gửi"
                onChange={(q) => setFilters({ q })}
                value={search.q}
              />
              <SelectDropdown
                ariaLabel="Sắp xếp"
                className="lg:w-44"
                onChange={(sort) => setFilters({ sort })}
                options={SORT_OPTIONS}
                value={search.sort}
              />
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
              subtitle={previewTarget.candidate?.fullName ?? 'Ứng viên'}
              title={previewTarget.invitedCvSnapshot?.name ?? 'CV đã mời'}
            />
          ) : null}
        </>
      )}
    </div>
  )
}

export default JobInvitationsTab
