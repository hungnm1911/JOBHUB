import {
  ArrowUpRight,
  BriefcaseBusiness,
  Calendar,
  ChevronDown,
  Crown,
  MailCheck,
  SearchX,
  UserCheck,
  UserPlus,
  UsersRound,
} from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { listRecruiterJobsApi } from '@/apis/recruiter-job.api'
import { ErrorState, ListSkeleton, Pager, StateMessage } from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'
import { MagicCard } from '@/components/ui/magic-card'
import { NumberTicker } from '@/components/ui/number-ticker'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { selectMembership } from '@/features/authentication/slice'
import { cn } from '@/lib/utils'
import { useAppSelector } from '@/store/hooks'
import { JOB_STATUS } from '@/utils/constant'

import useListSearch, { toListQuery, useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { JOB_STAGE_THEME } from '../status-styles'
import {
  JOB_LIST_SCOPE,
  JOB_ROLE,
  JOB_STATUS_LABEL,
  formatDay,
  getEffectiveJobStatus,
} from '../utils'
import AddSupportingDialog from './AddSupportingDialog'
import JobApplicationsPreview from './JobApplicationsPreview'
import { JobRoleChip, JobStatusLabel } from './JobStatusBadge'
import MyJobApplicationsPreview from './MyJobApplicationsPreview'
import { FilterBar, SearchInput } from './Panel'

const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Mới nhất' },
  { value: 'createdAt', label: 'Cũ nhất' },
  { value: 'title', label: 'Tiêu đề A–Z' },
  { value: 'applicationDeadline', label: 'Hạn nộp gần nhất' },
  { value: '-applicationDeadline', label: 'Hạn nộp xa nhất' },
]

const QUICK_STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: JOB_STATUS.PUBLISHED, label: JOB_STATUS_LABEL[JOB_STATUS.PUBLISHED] },
  { value: JOB_STATUS.DRAFT, label: JOB_STATUS_LABEL[JOB_STATUS.DRAFT] },
  { value: JOB_STATUS.PENDING_APPROVAL, label: JOB_STATUS_LABEL[JOB_STATUS.PENDING_APPROVAL] },
  { value: JOB_STATUS.CLOSED, label: JOB_STATUS_LABEL[JOB_STATUS.CLOSED] },
  { value: JOB_STATUS.EXPIRED, label: JOB_STATUS_LABEL[JOB_STATUS.EXPIRED] },
]

const SEARCH_SPEC = Object.freeze({
  q: 'text',
  status: ['', ...Object.values(JOB_STATUS)],
  sort: SORT_OPTIONS.map((option) => option.value),
})

// The team scope only returns Jobs the actor belongs to, so a non-Primary row is Supporting.
const roleOf = (job, membershipId) =>
  job.primaryRecruiterCompanyMemberId === membershipId ? JOB_ROLE.PRIMARY : JOB_ROLE.SUPPORTING

function ParticipatingSummaryStrip({ jobs, membershipId, total }) {
  const { primaryCount, supportingCount } = useMemo(() => {
    let primary = 0
    let supporting = 0
    for (const job of jobs) {
      if (roleOf(job, membershipId) === JOB_ROLE.PRIMARY) primary += 1
      else supporting += 1
    }
    return { primaryCount: primary, supportingCount: supporting }
  }, [jobs, membershipId])

  const cards = [
    {
      label: 'Tổng Job tham gia',
      sub: 'Trong đội tuyển dụng của bạn',
      value: total,
      icon: UsersRound,
      tone: 'bg-primary/10 text-primary border-primary/20',
    },
    {
      label: 'Phụ trách chính',
      sub: 'Trên trang hiển thị',
      value: primaryCount,
      icon: Crown,
      tone: 'bg-indigo-500/12 text-indigo-700 border-indigo-200',
    },
    {
      label: 'Vai trò hỗ trợ',
      sub: 'Trên trang hiển thị',
      value: supportingCount,
      icon: UserCheck,
      tone: 'bg-sky-500/12 text-sky-700 border-sky-200',
    },
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <MagicCard className="p-4 shadow-2xs" key={card.label}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
                <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                  {card.value == null ? '—' : <NumberTicker value={card.value} />}
                </p>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">{card.sub}</p>
              </div>
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-xl border',
                  card.tone,
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
            </div>
          </MagicCard>
        )
      })}
    </div>
  )
}

// Primary sees and assigns every Application; Supporting sees their own.
function ParticipatingJobRow({ job, role }) {
  const applicationsId = useId()
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const status = getEffectiveJobStatus(job)
  const isPrimary = role === JOB_ROLE.PRIMARY
  // The team can only change while the Job is recruiting.
  const canAddSupporting = isPrimary && status === JOB_STATUS.PUBLISHED
  // A Job that was never published cannot hold Applications.
  const canHaveApplications = status !== JOB_STATUS.DRAFT && status !== JOB_STATUS.PENDING_APPROVAL
  const accent = JOB_STAGE_THEME[status]?.accent ?? 'border-l-slate-300'

  return (
    <MagicCard
      as="li"
      className={cn(
        'border-l-[3.5px] p-5 shadow-2xs transition-all hover:border-primary/35 hover:shadow-sm',
        accent,
      )}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-60 flex-1 basis-80 space-y-2">
            <Link
              className="text-base font-bold tracking-tight break-words outline-none hover:text-primary focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring sm:text-[17px]"
              to={`/recruiter/jobs/${job.id}`}
            >
              {job.title || 'Chưa đặt tiêu đề'}
            </Link>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <JobStatusLabel status={status} />
              <JobRoleChip role={role} />
              <span className="inline-flex items-center gap-1 rounded-md border bg-secondary/45 px-2 py-0.5 tabular-nums">
                <Calendar aria-hidden="true" className="size-3" />
                Hạn nộp: {formatDay(job.applicationDeadline) ?? 'chưa đặt'}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {canHaveApplications && (
              <Button
                aria-controls={open ? applicationsId : undefined}
                aria-expanded={open}
                className="h-8 gap-1 px-2.5 text-xs"
                onClick={() => setOpen((value) => !value)}
                size="sm"
                type="button"
                variant="outline"
              >
                {open ? 'Ẩn hồ sơ' : 'Xem nhanh hồ sơ'}
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'size-3.5 transition-transform motion-reduce:transition-none',
                    open && 'rotate-180 text-primary',
                  )}
                />
              </Button>
            )}
            {canAddSupporting && (
              <Button
                aria-label="Thêm người hỗ trợ"
                className="size-8"
                onClick={() => setAdding(true)}
                size="icon"
                title="Thêm người hỗ trợ"
                type="button"
                variant="outline"
              >
                <UserPlus aria-hidden="true" className="size-4" />
              </Button>
            )}
            {canHaveApplications && (
              <Button
                asChild
                className="h-8 gap-1.5 px-2.5 text-xs"
                size="sm"
                variant="outline"
              >
                <Link to={`/recruiter/jobs/${job.id}?tab=invitations`}>
                  <MailCheck aria-hidden="true" className="size-3.5 text-primary" />
                  {isPrimary ? 'Lời mời' : 'Lời mời đã gửi'}
                </Link>
              </Button>
            )}
            <Button
              aria-label="Xem chi tiết"
              asChild
              className="size-8"
              size="icon"
              title="Chi tiết"
              variant="outline"
            >
              <Link to={`/recruiter/jobs/${job.id}`}>
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
        {!canHaveApplications && (
          <p className="text-xs text-muted-foreground">Tin chưa được đăng nên chưa nhận hồ sơ.</p>
        )}
        {canHaveApplications &&
          open &&
          (isPrimary ? (
            <JobApplicationsPreview id={applicationsId} job={job} />
          ) : (
            <MyJobApplicationsPreview id={applicationsId} job={job} />
          ))}
        {adding && (
          <AddSupportingDialog
            jobId={job.id}
            onAdded={() => setAdding(false)}
            onClose={() => setAdding(false)}
          />
        )}
      </div>
    </MagicCard>
  )
}

function ParticipatingJobList() {
  const membership = useAppSelector(selectMembership)
  const { search, setFilters, setPage, reset } = useListSearch(SEARCH_SPEC)
  const keyword = useDebouncedValue(search.q)
  const query = useMemo(
    () => ({ ...toListQuery({ ...search, q: keyword }), scope: JOB_LIST_SCOPE.MY_TEAM }),
    [search, keyword],
  )
  const { data, loading, error, reload } = useResource(listRecruiterJobsApi, query)
  const jobs = useMemo(() => data?.jobs ?? [], [data?.jobs])
  const hasFilters = Boolean(search.q || search.status)

  let body
  if (loading) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <ListSkeleton label="Đang tải danh sách Job" />
      </div>
    )
  } else if (error) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <ErrorState error={error} onRetry={reload} />
      </div>
    )
  } else if (jobs.length === 0) {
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
              ? 'Không có Job nào khớp với bộ lọc.'
              : 'Bạn chưa phụ trách hoặc hỗ trợ Job nào.'
          }
          icon={hasFilters ? SearchX : BriefcaseBusiness}
          title={hasFilters ? 'Không có kết quả' : 'Chưa có Job'}
        />
      </div>
    )
  } else {
    body = (
      <>
        <ul aria-label="Job tôi tham gia" className="space-y-3">
          {jobs.map((job) => (
            <ParticipatingJobRow job={job} key={job.id} role={roleOf(job, membership?.id)} />
          ))}
        </ul>
        {data.pagination?.totalPages > 1 && (
          <div className="overflow-hidden rounded-xl border bg-card [&>div]:border-t-0">
            <Pager onPageChange={setPage} pagination={data.pagination} unit="Job" />
          </div>
        )}
      </>
    )
  }

  return (
    <div className="space-y-4">
      {!error && (
        <ParticipatingSummaryStrip
          jobs={jobs}
          membershipId={membership?.id}
          total={data?.pagination?.total ?? null}
        />
      )}

      <FilterBar className="space-y-3" stacked>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput
            label="Tìm theo tiêu đề Job"
            onChange={(q) => setFilters({ q })}
            value={search.q}
          />
          <SelectDropdown
            ariaLabel="Sắp xếp"
            className="lg:w-48"
            onChange={(sort) => setFilters({ sort })}
            options={SORT_OPTIONS}
            value={search.sort}
          />
        </div>
        <div
          aria-label="Lọc nhanh trạng thái Job"
          className="flex flex-wrap items-center gap-1.5 border-t pt-2.5"
          role="toolbar"
        >
          {QUICK_STATUS_TABS.map((tab) => {
            const active = search.status === tab.value
            const dotClass = tab.value ? JOB_STAGE_THEME[tab.value]?.dot : null
            return (
              <button
                aria-pressed={active}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'bg-secondary/75 text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
                key={tab.value || 'all'}
                onClick={() => setFilters({ status: tab.value })}
                type="button"
              >
                {dotClass && !active && (
                  <span aria-hidden="true" className={cn('size-1.5 rounded-full', dotClass)} />
                )}
                {tab.label}
              </button>
            )
          })}
        </div>
      </FilterBar>

      {body}
    </div>
  )
}

export default ParticipatingJobList
