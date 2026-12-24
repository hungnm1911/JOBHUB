import {
  AlertCircle,
  ArrowUpRight,
  BriefcaseBusiness,
  Calendar,
  ChevronDown,
  FileEdit,
  FolderKanban,
  MailCheck,
  Pencil,
  SearchX,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { listManagedJobsApi } from '@/apis/recruiter-job.api'
import { ErrorState, ListSkeleton, Pager, StateMessage } from '@/components/common/ListStates'
import { BorderBeam } from '@/components/ui/border-beam'
import { Button } from '@/components/ui/button'
import { MagicCard } from '@/components/ui/magic-card'
import { NumberTicker } from '@/components/ui/number-ticker'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import useCvCatalogOptions from '@/features/candidate-cvs/hooks/useCvCatalogOptions'
import { APPLICATION_STATUS_LABEL } from '@/features/candidate-dashboard/utils'
import { EMPLOYMENT_TYPE_LABEL, formatSalary } from '@/features/job-discovery/utils'
import { cn } from '@/lib/utils'
import { JOB_STATUS } from '@/utils/constant'

import useDistrictNames from '../hooks/useDistrictNames'
import useListSearch, { toListQuery, useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { APPLICATION_STAGE_THEME, JOB_STAGE_THEME } from '../status-styles'
import {
  JOB_STATUS_LABEL,
  PIPELINE_STATUSES,
  formatDay,
  getEffectiveJobStatus,
} from '../utils'
import AddSupportingDialog from './AddSupportingDialog'
import { StatusDot } from './ApplicationStatusLabel'
import JobApplicationsPreview from './JobApplicationsPreview'
import { JobStatusLabel } from './JobStatusBadge'
import { FilterBar, SearchInput } from './Panel'

const SEARCH_SPEC = Object.freeze({
  q: 'text',
  status: ['', ...Object.values(JOB_STATUS)],
  sort: ['-createdAt', 'createdAt', 'title', '-title'],
})

const QUICK_STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: JOB_STATUS.PUBLISHED, label: JOB_STATUS_LABEL[JOB_STATUS.PUBLISHED] },
  { value: JOB_STATUS.DRAFT, label: JOB_STATUS_LABEL[JOB_STATUS.DRAFT] },
  { value: JOB_STATUS.PENDING_APPROVAL, label: JOB_STATUS_LABEL[JOB_STATUS.PENDING_APPROVAL] },
  { value: JOB_STATUS.CLOSED, label: JOB_STATUS_LABEL[JOB_STATUS.CLOSED] },
  { value: JOB_STATUS.EXPIRED, label: JOB_STATUS_LABEL[JOB_STATUS.EXPIRED] },
]

const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Mới nhất' },
  { value: 'createdAt', label: 'Cũ nhất' },
  { value: 'title', label: 'Tiêu đề A–Z' },
  { value: '-title', label: 'Tiêu đề Z–A' },
]

function ManagedSummaryStrip({ items, totalJobs }) {
  const stats = useMemo(() => {
    let recruiting = 0
    let draftsOrPending = 0
    let unassignedTotal = 0
    for (const item of items) {
      const effective = getEffectiveJobStatus(item.job)
      if (effective === JOB_STATUS.PUBLISHED) recruiting += 1
      if (effective === JOB_STATUS.DRAFT || effective === JOB_STATUS.PENDING_APPROVAL) {
        draftsOrPending += 1
      }
      unassignedTotal += item.unassignedCount ?? 0
    }
    return { recruiting, draftsOrPending, unassignedTotal }
  }, [items])

  const cards = [
    {
      label: 'Tổng Job phụ trách',
      sub: 'Toàn bộ phạm vi của bạn',
      value: totalJobs,
      icon: FolderKanban,
      tone: 'bg-primary/10 text-primary border-primary/20',
    },
    {
      label: 'Đang tuyển',
      sub: 'Trên trang hiển thị',
      value: stats.recruiting,
      icon: Sparkles,
      tone: 'bg-emerald-500/12 text-emerald-700 border-emerald-200',
    },
    {
      label: 'Nháp & Chờ duyệt',
      sub: 'Trên trang hiển thị',
      value: stats.draftsOrPending,
      icon: FileEdit,
      tone: 'bg-indigo-500/12 text-indigo-700 border-indigo-200',
    },
    {
      label: 'Chưa phân công',
      sub: stats.unassignedTotal > 0 ? 'Hồ sơ cần giao người xử lý' : 'Tất cả đã có người xử lý',
      value: stats.unassignedTotal,
      icon: AlertCircle,
      tone:
        stats.unassignedTotal > 0
          ? 'bg-amber-500/15 text-amber-800 border-amber-300'
          : 'bg-slate-500/10 text-slate-700 border-slate-200',
      highlight: stats.unassignedTotal > 0,
    },
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <MagicCard
            className={cn(
              'p-4 shadow-2xs transition-colors',
              card.highlight && 'border-amber-300/90 bg-amber-50/35',
            )}
            key={card.label}
          >
            {card.highlight && (
              <BorderBeam colorFrom="#f59e0b" colorTo="#ea580c" duration={6} size={56} />
            )}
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

function ManagedJobCard({ item, locationLabel, onChanged }) {
  const { job } = item
  const applicationsId = useId()
  const hasApplications = item.applicationCount > 0
  const [open, setOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [adding, setAdding] = useState(false)
  const status = getEffectiveJobStatus(job)
  // The team can only change while the Job is recruiting.
  const canAddSupporting = status === JOB_STATUS.PUBLISHED
  const isDraft = status === JOB_STATUS.DRAFT
  const facts = [
    locationLabel,
    EMPLOYMENT_TYPE_LABEL[job.employmentType],
    job.salary ? formatSalary(job.salary) : null,
  ].filter(Boolean)
  const counts = PIPELINE_STATUSES.filter((pipelineStatus) => item.countsByStatus?.[pipelineStatus] > 0)
  const accent = JOB_STAGE_THEME[status]?.accent ?? 'border-l-slate-300'

  return (
    <MagicCard
      as="li"
      className={cn(
        'border-l-[3.5px] p-5 shadow-2xs transition-all hover:border-primary/35 hover:shadow-sm',
        accent,
      )}
    >
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                className="text-base font-bold tracking-tight break-words outline-none hover:text-primary focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring sm:text-[17px]"
                to={`/recruiter/jobs/${job.id}`}
              >
                {job.title || 'Chưa đặt tiêu đề'}
              </Link>
              <JobStatusLabel status={status} />
              {item.unassignedCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900 tabular-nums">
                  {item.unassignedCount} chưa phân công
                </span>
              )}
            </div>
            {facts.length > 0 && (
              <p className="text-sm text-muted-foreground">{facts.join(' · ')}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {isDraft && (
              <Button
                aria-label="Sửa nháp"
                asChild
                className="size-8"
                size="icon"
                title="Sửa nháp"
                variant="outline"
              >
                <Link to={`/recruiter/jobs/${job.id}/edit`}>
                  <Pencil aria-hidden="true" className="size-4" />
                </Link>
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
            {status !== JOB_STATUS.DRAFT && status !== JOB_STATUS.PENDING_APPROVAL && (
              <Button
                aria-label="Xem lời mời đã gửi"
                asChild
                className="size-8"
                size="icon"
                title="Lời mời đã gửi"
                variant="outline"
              >
                <Link to={`/recruiter/jobs/${job.id}?tab=invitations`}>
                  <MailCheck aria-hidden="true" className="size-4" />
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

        <dl className="flex flex-wrap gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 rounded-lg border bg-secondary/45 px-2.5 py-1">
            <BriefcaseBusiness aria-hidden="true" className="size-3.5 text-primary" />
            <dt className="text-muted-foreground">Tổng hồ sơ:</dt>
            <dd className="font-semibold text-foreground tabular-nums">{item.applicationCount}</dd>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border bg-secondary/45 px-2.5 py-1">
            <Users aria-hidden="true" className="size-3.5 text-sky-600" />
            <dt className="text-muted-foreground">Người hỗ trợ:</dt>
            <dd className="font-semibold text-foreground tabular-nums">
              {item.supportingRecruiterCount}
            </dd>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border bg-secondary/45 px-2.5 py-1">
            <Calendar aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <dt className="text-muted-foreground">Ngày tạo:</dt>
            <dd className="font-medium text-foreground tabular-nums">{formatDay(job.createdAt)}</dd>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border bg-secondary/45 px-2.5 py-1">
            <dt className="text-muted-foreground">Hạn nộp:</dt>
            <dd className="font-medium text-foreground tabular-nums">
              {formatDay(job.applicationDeadline) ?? 'Chưa đặt'}
            </dd>
          </div>
        </dl>

        {counts.length > 0 && (
          <ul aria-label="Hồ sơ theo trạng thái" className="flex flex-wrap gap-2">
            <li>
              <button
                aria-controls={applicationsId}
                aria-pressed={open && statusFilter === ''}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary/45 px-2.5 py-0.5 text-xs font-medium text-foreground outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring',
                  open && statusFilter === '' ? 'ring-2 ring-primary' : 'hover:shadow-sm',
                )}
                onClick={() => {
                  setStatusFilter('')
                  setOpen(true)
                }}
                title="Hiện tất cả hồ sơ"
                type="button"
              >
                <span>Tất cả</span>
                <span className="font-bold tabular-nums">{item.applicationCount}</span>
              </button>
            </li>
            {counts.map((pipelineStatus) => {
              const active = open && statusFilter === pipelineStatus
              return (
                <li key={pipelineStatus}>
                  <button
                    aria-controls={applicationsId}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring',
                      APPLICATION_STAGE_THEME[pipelineStatus]?.badge ??
                        'border-border bg-secondary/45 text-muted-foreground',
                      active ? 'ring-2 ring-primary' : 'hover:shadow-sm',
                    )}
                    onClick={() => {
                      if (active) {
                        setStatusFilter('')
                      } else {
                        setStatusFilter(pipelineStatus)
                        setOpen(true)
                      }
                    }}
                    title={active ? 'Bỏ lọc' : `Lọc hồ sơ ${APPLICATION_STATUS_LABEL[pipelineStatus]}`}
                    type="button"
                  >
                    <StatusDot status={pipelineStatus} />
                    <span>{APPLICATION_STATUS_LABEL[pipelineStatus]}</span>
                    <span className="font-bold tabular-nums">
                      {item.countsByStatus[pipelineStatus]}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {hasApplications && (
          <div className="pt-0.5">
            <Button
              aria-controls={open ? applicationsId : undefined}
              aria-expanded={open}
              className="-ml-2.5 text-muted-foreground hover:text-primary"
              onClick={() => setOpen((value) => !value)}
              size="sm"
              type="button"
              variant="ghost"
            >
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  'size-4 transition-transform motion-reduce:transition-none',
                  open && 'rotate-180 text-primary',
                )}
              />
              {open ? 'Ẩn danh sách hồ sơ' : `Xem nhanh hồ sơ (${item.applicationCount})`}
            </Button>
          </div>
        )}
        {hasApplications && open && (
          <JobApplicationsPreview
            id={applicationsId}
            job={job}
            onChanged={onChanged}
            status={statusFilter}
          />
        )}
        {adding && (
          <AddSupportingDialog
            jobId={job.id}
            onAdded={() => {
              setAdding(false)
              onChanged()
            }}
            onClose={() => setAdding(false)}
          />
        )}
      </div>
    </MagicCard>
  )
}

function ManagedJobList() {
  const { search, setFilters, setPage, reset } = useListSearch(SEARCH_SPEC)
  const keyword = useDebouncedValue(search.q)
  const query = useMemo(() => toListQuery({ ...search, q: keyword }), [search, keyword])
  const { data, loading, error, reload } = useResource(listManagedJobsApi, query)
  const catalogs = useCvCatalogOptions()
  const items = useMemo(() => data?.managedJobs ?? [], [data?.managedJobs])
  const districtNames = useDistrictNames(
    items.map((item) => item.job.location?.provinceCode).filter(Boolean),
  )
  const provinceNames = new Map(catalogs.provinces.map((province) => [province.code, province.name]))
  const hasFilters = Boolean(search.q || search.status)

  const locationLabel = (location) =>
    location?.provinceCode
      ? [
          districtNames[location.provinceCode]?.[location.districtCode],
          provinceNames.get(location.provinceCode),
        ]
          .filter(Boolean)
          .join(', ')
      : null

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
  } else if (items.length === 0) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <StateMessage
          action={
            hasFilters || search.page > 1 ? (
              <Button onClick={reset} size="sm" type="button" variant="outline">
                Xóa bộ lọc
              </Button>
            ) : null
          }
          description={
            hasFilters
              ? 'Không có Job nào khớp với bộ lọc.'
              : 'Job bạn tạo sẽ hiện ở đây, kể cả khi còn là bản nháp.'
          }
          icon={hasFilters ? SearchX : BriefcaseBusiness}
          title={hasFilters ? 'Không có kết quả' : 'Chưa có Job nào'}
        />
      </div>
    )
  } else {
    body = (
      <>
        <ul aria-label="Job phụ trách chính" className="space-y-3">
          {items.map((item) => (
            <ManagedJobCard
              item={item}
              key={item.job.id}
              locationLabel={locationLabel(item.job.location)}
              onChanged={reload}
            />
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
        <ManagedSummaryStrip items={items} totalJobs={data?.pagination?.total ?? null} />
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
            className="lg:w-44"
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

export default ManagedJobList
