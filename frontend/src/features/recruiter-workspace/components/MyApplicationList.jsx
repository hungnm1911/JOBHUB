import {
  ArrowUpRight,
  BriefcaseBusiness,
  ClipboardList,
  Inbox,
  RotateCcw,
  SearchX,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { listMyApplicationsApi } from '@/apis/recruiter-application.api'
import { ErrorState, ListSkeleton, Pager, StateMessage } from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'
import { MagicCard } from '@/components/ui/magic-card'
import { NumberTicker } from '@/components/ui/number-ticker'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { APPLICATION_STATUS_LABEL } from '@/features/candidate-dashboard/utils'
import { cn } from '@/lib/utils'
import { APPLICATION_SOURCE } from '@/utils/constant'

import useListSearch, { toListQuery, useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { APPLICATION_STAGE_THEME } from '../status-styles'
import { PIPELINE_STATUSES, SOURCE_OPTIONS, formatDay } from '../utils'
import { SourceChip } from './ApplicationChips'
import ApplicationStatusLabel from './ApplicationStatusLabel'
import JobFilterCombobox from './JobFilterCombobox'
import { Avatar, FilterBar, SearchInput } from './Panel'

const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Nộp mới nhất' },
  { value: 'createdAt', label: 'Nộp cũ nhất' },
  { value: '-updatedAt', label: 'Mới cập nhật' },
  { value: 'updatedAt', label: 'Cập nhật cũ nhất' },
]

const SEARCH_SPEC = Object.freeze({
  q: 'text',
  jobId: 'id',
  status: ['', ...PIPELINE_STATUSES],
  source: ['', ...Object.values(APPLICATION_SOURCE)],
  sort: SORT_OPTIONS.map((option) => option.value),
})

function MyApplicationList() {
  const { search, setFilters, setPage, reset } = useListSearch(SEARCH_SPEC)
  const [pickedJob, setPickedJob] = useState({ id: '', title: '' })
  const keyword = useDebouncedValue(search.q)
  const query = useMemo(() => toListQuery({ ...search, q: keyword }), [search, keyword])
  const { data, loading, error, reload } = useResource(listMyApplicationsApi, query)
  const hasFilters = Boolean(search.q || search.jobId || search.status || search.source)

  // Historical Jobs from loaded Applications stay selectable even if the Recruiter left the team.
  const fallbackJobs = useMemo(() => {
    const byId = new Map()
    for (const application of data?.applications ?? []) {
      if (application.jobId && !byId.has(application.jobId)) {
        byId.set(application.jobId, {
          id: application.jobId,
          title: application.job?.title,
          status: application.job?.status,
          applicationDeadline: application.job?.applicationDeadline,
        })
      }
    }
    return [...byId.values()]
  }, [data?.applications])

  const activeJobTitle = useMemo(() => {
    if (!search.jobId) return null
    if (pickedJob.id === search.jobId && pickedJob.title) return pickedJob.title
    return fallbackJobs.find((job) => job.id === search.jobId)?.title ?? null
  }, [fallbackJobs, pickedJob, search.jobId])

  let body
  if (loading) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <ListSkeleton label="Đang tải hồ sơ được giao" />
      </div>
    )
  } else if (error) {
    body = (
      <div className="overflow-hidden rounded-xl border bg-card">
        <ErrorState error={error} onRetry={reload} />
      </div>
    )
  } else if (data.applications.length === 0) {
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
              ? 'Không có hồ sơ nào khớp với điều kiện lọc hiện tại.'
              : 'Hiện chưa có hồ sơ nào được giao cho bạn.'
          }
          icon={hasFilters ? SearchX : Inbox}
          title={hasFilters ? 'Không có kết quả' : 'Chưa có hồ sơ'}
        />
      </div>
    )
  } else {
    body = (
      <>
        <ul aria-label="Hồ sơ được giao" className="space-y-3">
          {data.applications.map((application) => {
            const stageTheme = APPLICATION_STAGE_THEME[application.status]
            const stageDot = stageTheme?.dot
            const isFilteredJob = search.jobId === application.jobId
            return (
              <MagicCard
                as="li"
                className={cn(
                  'group border-l-4 px-5 py-4 shadow-xs transition-all hover:border-primary/45 hover:shadow-md',
                  application.isActiveWorkload
                    ? 'border-l-primary'
                    : 'border-l-slate-400 bg-muted/40',
                )}
                key={application.id}
              >
                <div className="flex flex-wrap items-center gap-3.5">
                  <Avatar className="size-10" person={application.candidate} />
                  <div className="min-w-0 flex-1">
                    <Link
                      className="rounded-sm text-sm font-bold tracking-tight break-words outline-none after:absolute after:inset-0 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring sm:text-base"
                      to={`/recruiter/my-applications/${application.id}`}
                    >
                      {application.candidate?.fullName ?? 'Ứng viên'}
                    </Link>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted-foreground">
                      <SourceChip source={application.source} />
                      {application.jobId && (
                        <button
                          aria-label={`Lọc theo Job ${application.job?.title ?? ''}`}
                          aria-pressed={isFilteredJob}
                          className={cn(
                            'relative z-20 inline-flex max-w-72 items-center gap-1 rounded-md border px-2 py-0.5 font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isFilteredJob
                              ? 'border-primary/40 bg-primary/12 text-primary'
                              : 'border-primary/15 bg-primary/5 text-foreground/90 hover:border-primary/40 hover:bg-primary/10 hover:text-primary',
                          )}
                          onClick={() => {
                            const nextId = isFilteredJob ? '' : application.jobId
                            setPickedJob({
                              id: nextId,
                              title: nextId ? (application.job?.title ?? '') : '',
                            })
                            setFilters({ jobId: nextId })
                          }}
                          title={
                            isFilteredJob
                              ? 'Bấm để bỏ lọc Job này'
                              : 'Bấm để chỉ xem hồ sơ thuộc Job này'
                          }
                          type="button"
                        >
                          <BriefcaseBusiness
                            aria-hidden="true"
                            className="size-3 shrink-0 text-primary"
                          />
                          <span className="truncate">
                            {application.job?.title ?? 'Job tuyển dụng'}
                          </span>
                        </button>
                      )}
                      <span className="tabular-nums">
                        Nộp ngày {formatDay(application.appliedAt)}
                      </span>
                      {!application.isActiveWorkload && (
                        <span className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 font-medium text-muted-foreground">
                          {stageDot && (
                            <span
                              aria-hidden="true"
                              className={cn('size-1.5 rounded-full', stageDot)}
                            />
                          )}
                          Đã kết thúc
                        </span>
                      )}
                    </div>
                  </div>
                  <ApplicationStatusLabel status={application.status} />
                </div>
              </MagicCard>
            )
          })}
        </ul>
        {data.pagination?.totalPages > 1 && (
          <div className="overflow-hidden rounded-xl border bg-card [&>div]:border-t-0">
            <Pager onPageChange={setPage} pagination={data.pagination} unit="hồ sơ" />
          </div>
        )}
      </>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <MagicCard className="p-4 shadow-2xs" role="status">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Khối lượng đang xử lý</p>
              <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-primary tabular-nums">
                {data?.currentWorkloadCount == null ? (
                  '…'
                ) : (
                  <NumberTicker className="text-primary" value={data.currentWorkloadCount} />
                )}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Hồ sơ chưa kết thúc được giao cho bạn
              </p>
            </div>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <ClipboardList aria-hidden="true" className="size-4" />
            </span>
          </div>
        </MagicCard>

        <MagicCard className="p-4 shadow-2xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Kết quả khớp bộ lọc</p>
              <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                {data?.pagination?.total == null ? (
                  '…'
                ) : (
                  <NumberTicker value={data.pagination.total} />
                )}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {hasFilters ? 'Đang áp dụng điều kiện lọc' : 'Bao gồm cả hồ sơ đã kết thúc'}
              </p>
            </div>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-500/12 text-sky-700">
              <BriefcaseBusiness aria-hidden="true" className="size-4" />
            </span>
          </div>
        </MagicCard>
      </div>

      <FilterBar className="space-y-3" stacked>
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <SearchInput
            label="Tìm theo tên ứng viên hoặc Job"
            onChange={(q) => setFilters({ q })}
            value={search.q}
          />
          <div className="grid gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
            <JobFilterCombobox
              className="lg:w-64"
              fallbackJobs={fallbackJobs}
              onChange={(jobId, title = '') => {
                setPickedJob({ id: jobId, title })
                setFilters({ jobId })
              }}
              value={search.jobId}
            />
            <SelectDropdown
              ariaLabel="Lọc theo nguồn"
              className="lg:w-36"
              onChange={(source) => setFilters({ source })}
              options={SOURCE_OPTIONS}
              value={search.source}
            />
            <SelectDropdown
              ariaLabel="Sắp xếp"
              className="lg:w-40"
              onChange={(sort) => setFilters({ sort })}
              options={SORT_OPTIONS}
              value={search.sort}
            />
          </div>
        </div>

        <div
          aria-label="Lọc nhanh theo trạng thái hồ sơ"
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
          {PIPELINE_STATUSES.map((status) => {
            const active = search.status === status
            const dotClass = APPLICATION_STAGE_THEME[status]?.dot
            return (
              <button
                aria-pressed={active}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'bg-secondary/75 text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
                key={status}
                onClick={() => setFilters({ status: active ? '' : status })}
                type="button"
              >
                {dotClass && !active && (
                  <span aria-hidden="true" className={cn('size-1.5 rounded-full', dotClass)} />
                )}
                {APPLICATION_STATUS_LABEL[status]}
              </button>
            )
          })}
        </div>
      </FilterBar>

      {hasFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {search.jobId && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/8 py-1 pr-1.5 pl-2.5 text-xs font-medium text-foreground">
                <BriefcaseBusiness aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                <span className="max-w-56 truncate">
                  {activeJobTitle ?? 'Đang lọc theo Job'}
                </span>
                <Link
                  className="inline-flex items-center gap-0.5 rounded px-1 text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  title="Mở chi tiết Job"
                  to={`/recruiter/jobs/${search.jobId}`}
                >
                  Mở
                  <ArrowUpRight aria-hidden="true" className="size-3" />
                </Link>
                <button
                  aria-label="Bỏ lọc Job"
                  className="inline-flex size-5 items-center justify-center rounded text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setFilters({ jobId: '' })}
                  type="button"
                >
                  <X aria-hidden="true" className="size-3" />
                </button>
              </span>
            )}
          </div>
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
        </div>
      )}

      {body}
    </div>
  )
}

export default MyApplicationList
