import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  Search,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'

import { listRecruiterJobsApi } from '@/apis/recruiter-job.api'
import {
  ErrorState,
  ListSkeleton,
  Pager,
  StateMessage,
} from '@/components/common/ListStates'
import { Input } from '@/components/ui/Input'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { formatSalary } from '@/features/job-discovery/public'
import {
  formatDay,
  getEffectiveJobStatus,
  JobStatusBadge,
  JOB_STAGE_THEME,
  toListQuery,
  useDebouncedValue,
  useListSearch,
  useResource,
} from '@/features/recruiter-workspace/public'
import { cn } from '@/lib/utils'
import { JOB_STATUS } from '@/utils/constant'

import CompanyPageHeader from './CompanyPageHeader'

const filters = {
  q: 'text',
  status: [
    JOB_STATUS.PENDING_APPROVAL,
    JOB_STATUS.PUBLISHED,
    JOB_STATUS.CLOSED,
    JOB_STATUS.EXPIRED,
  ],
  sort: ['-createdAt', 'createdAt', 'title', 'applicationDeadline'],
}
const statuses = [
  [JOB_STATUS.PENDING_APPROVAL, 'Chờ duyệt'],
  [JOB_STATUS.PUBLISHED, 'Đã đăng'],
  [JOB_STATUS.CLOSED, 'Đã đóng'],
  [JOB_STATUS.EXPIRED, 'Hết hạn'],
]

function CompanyJobs() {
  const { search, setFilters, setPage } = useListSearch(filters)
  const q = useDebouncedValue(search.q)
  const query = useMemo(() => toListQuery({ ...search, q }), [search, q])
  const { data, loading, error, reload } = useResource(
    listRecruiterJobsApi,
    query,
  )
  return (
    <div className="space-y-5">
      <CompanyPageHeader
        description="Kiểm soát nội dung đăng tuyển, đội phụ trách và phân công hồ sơ tại một nơi."
        title="Job tuyển dụng"
      />
      <nav
        aria-label="Lọc Job theo trạng thái"
        className="flex flex-wrap gap-1 rounded-xl border bg-card p-2"
      >
        {statuses.map(([value, label]) => (
          <button
            aria-pressed={search.status === value}
            className={cn(
              'min-h-10 rounded-lg px-4 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              search.status === value
                ? JOB_STAGE_THEME[value].badge +
                    ' ring-1 ring-inset ring-current'
                : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
            )}
            key={value}
            onClick={() => setFilters({ status: value })}
            type="button"
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_13rem] sm:p-5">
        <label className="space-y-1 text-sm">
          <span>Tìm theo tiêu đề</span>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
            />
            <Input
              className="pl-9"
              placeholder="VD: Frontend Engineer, Chuyên viên kinh doanh…"
              onChange={(e) => setFilters({ q: e.target.value })}
              type="search"
              value={search.q}
            />
          </div>
        </label>
        <div className="space-y-1 text-sm">
          <span>Sắp xếp</span>
          <SelectDropdown
            ariaLabel="Sắp xếp"
            onChange={(sort) => setFilters({ sort })}
            options={[
              { value: '-createdAt', label: 'Mới nhất' },
              { value: 'createdAt', label: 'Cũ nhất' },
              { value: 'title', label: 'Tiêu đề A–Z' },
              { value: 'applicationDeadline', label: 'Hạn nhận hồ sơ' },
            ]}
            value={search.sort}
          />
        </div>
      </div>
      <section
        aria-label="Danh sách Job"
        className="overflow-hidden rounded-xl border bg-card"
      >
        <div className="cm-section-title flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
          <h2 className="font-semibold">Danh sách Job</h2>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {!loading && !error && data
              ? `${data.pagination.total} Job phù hợp`
              : 'Dữ liệu tuyển dụng của công ty'}
          </p>
        </div>
        {loading ? (
          <div className="rounded-xl border bg-card px-5">
            <ListSkeleton label="Đang tải Job" />
          </div>
        ) : error ? (
          <div className="rounded-xl border bg-card px-5">
            <ErrorState error={error} onRetry={reload} />
          </div>
        ) : data.jobs.length === 0 ? (
          <div className="rounded-xl border bg-card px-5">
            <StateMessage
              description="Job phù hợp với trạng thái và từ khóa sẽ xuất hiện tại đây."
              title="Không có Job phù hợp"
            />
          </div>
        ) : (
          <div className="divide-y">
            <ul className="divide-y">
              {data.jobs.map((job) => (
                <li
                  className={cn(
                    'grid items-start gap-4 border-l-[3px] p-5 transition-colors hover:bg-secondary/30 md:grid-cols-[minmax(0,1fr)_auto] md:items-center',
                    JOB_STAGE_THEME[getEffectiveJobStatus(job)]?.accent,
                  )}
                  key={job.id}
                >
                  <div className="flex min-w-0 items-start gap-4">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'hidden size-11 shrink-0 items-center justify-center rounded-lg border sm:flex',
                        JOB_STAGE_THEME[getEffectiveJobStatus(job)]?.badge,
                      )}
                    >
                      <BriefcaseBusiness className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <Link
                        className="rounded-sm font-semibold break-words outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                        to={`/company/jobs/${job.id}`}
                      >
                        {job.title}
                      </Link>
                      <p className="w-fit rounded-md bg-emerald-50 px-2 py-1 text-sm font-medium text-emerald-800">
                        {formatSalary(job.salary)}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <JobStatusBadge status={getEffectiveJobStatus(job)} />
                        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                          <CalendarDays
                            aria-hidden="true"
                            className="size-3.5"
                          />
                          Hạn nhận hồ sơ:{' '}
                          {formatDay(job.applicationDeadline) ?? 'Chưa có'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Link
                    className="inline-flex min-h-10 w-fit items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-primary outline-none hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring"
                    to={`/company/jobs/${job.id}`}
                  >
                    {job.status === JOB_STATUS.PENDING_APPROVAL
                      ? 'Xét duyệt'
                      : 'Quản lý Job'}
                    <ArrowUpRight aria-hidden="true" className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="[&>div]:border-t-0">
              <Pager
                onPageChange={setPage}
                pagination={data.pagination}
                unit="Job"
              />
            </div>
          </div>
        )}
      </section>
      {search.status === JOB_STATUS.PUBLISHED && (
        <p className="text-sm text-muted-foreground">
          Nhóm đã đăng có thể gồm Job đã đến hạn nhưng máy chủ chưa cập nhật
          trạng thái. Nhãn trên từng Job thể hiện hiệu lực hiện tại.
        </p>
      )}
    </div>
  )
}

export default CompanyJobs
