import { ArrowUpRight, UserPlus } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'

import { listCompanyRecruitersApi } from '@/apis/company-recruiter.api'
import {
  ErrorState,
  ListSkeleton,
  Pager,
  StateMessage,
} from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/Input'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import {
  toListQuery,
  useDebouncedValue,
  useListSearch,
  useResource,
  getAvatarTone,
} from '@/features/recruiter-workspace/public'
import { getInitials } from '@/features/authentication/utils'
import { COMPANY_MEMBER_STATUS } from '@/utils/constant'

import CompanyPageHeader from './CompanyPageHeader'

import { recruiterReadiness, recruiterReadinessClass } from '../utils'

const filters = {
  q: 'text',
  membershipStatus: ['', ...Object.values(COMPANY_MEMBER_STATUS)],
  sort: ['fullName', '-createdAt', 'createdAt', 'employeeCode'],
}

function CompanyRecruiters() {
  const { search, setFilters, setPage } = useListSearch(filters)
  const q = useDebouncedValue(search.q)
  const query = useMemo(() => toListQuery({ ...search, q }), [search, q])
  const { data, loading, error, reload } = useResource(
    listCompanyRecruitersApi,
    query,
  )
  return (
    <div className="space-y-5">
      <CompanyPageHeader
        tone="team"
        actions={
          <Button asChild>
            <Link to="/company/recruiters/new">
              <UserPlus aria-hidden="true" className="size-4" />
              Tạo Recruiter
            </Link>
          </Button>
        }
        description="Kết nối nhân sự, quản lý quyền truy cập và giữ trách nhiệm tuyển dụng luôn rõ ràng."
        title="Đội tuyển dụng"
      />
      <div className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[minmax(0,1fr)_14rem_12rem]">
        <label className="space-y-1 text-sm">
          <span>Tìm tên, email, mã nhân viên hoặc chức danh</span>
          <Input
            onChange={(e) => setFilters({ q: e.target.value })}
            placeholder="Tìm thành viên trong đội…"
            type="search"
            value={search.q}
          />
        </label>
        <div className="space-y-1 text-sm">
          <span>Trạng thái tại công ty</span>
          <SelectDropdown
            ariaLabel="Trạng thái tại công ty"
            onChange={(membershipStatus) => setFilters({ membershipStatus })}
            options={[
              { value: '', label: 'Tất cả trạng thái' },
              {
                value: COMPANY_MEMBER_STATUS.ACTIVE,
                label: 'Active (gồm chờ kích hoạt)',
              },
              { value: COMPANY_MEMBER_STATUS.LOCKED, label: 'Đang khóa' },
              {
                value: COMPANY_MEMBER_STATUS.TERMINATED,
                label: 'Đã chấm dứt',
              },
            ]}
            value={search.membershipStatus}
          />
        </div>
        <div className="space-y-1 text-sm">
          <span>Sắp xếp</span>
          <SelectDropdown
            ariaLabel="Sắp xếp"
            onChange={(sort) => setFilters({ sort })}
            options={[
              { value: 'fullName', label: 'Tên A–Z' },
              { value: '-createdAt', label: 'Mới nhất' },
              { value: 'createdAt', label: 'Cũ nhất' },
              { value: 'employeeCode', label: 'Mã nhân viên' },
            ]}
            value={search.sort}
          />
        </div>
      </div>
      <section
        aria-label="Recruiter của công ty"
        className="overflow-hidden rounded-xl border bg-card"
      >
        <div
          data-cm-tone="team"
          className="cm-section-title flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4"
        >
          <h2 className="font-semibold">Thành viên trong đội</h2>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {!loading && !error && data
              ? `${data.pagination.total} Recruiter phù hợp`
              : 'Nhân sự tuyển dụng của công ty'}
          </p>
        </div>
        {loading ? (
          <div className="rounded-xl border bg-card px-5">
            <ListSkeleton label="Đang tải Recruiter" />
          </div>
        ) : error ? (
          <div className="rounded-xl border bg-card px-5">
            <ErrorState error={error} onRetry={reload} />
          </div>
        ) : data.recruiters.length === 0 ? (
          <div className="rounded-xl border bg-card px-5">
            <StateMessage
              description="Tạo Recruiter đầu tiên hoặc thay đổi bộ lọc tìm kiếm."
              title="Chưa có Recruiter phù hợp"
            />
          </div>
        ) : (
          <div className="divide-y">
            <ul className="divide-y">
              {data.recruiters.map((recruiter) => (
                <li
                  className="grid items-start gap-4 p-5 transition-colors hover:bg-secondary/30 md:grid-cols-[minmax(0,1fr)_12rem_auto] md:items-center"
                  key={recruiter.id}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${getAvatarTone(
                        recruiter.fullName,
                      )}`}
                    >
                      {getInitials(recruiter.fullName)}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <Link
                        className="rounded-sm font-semibold break-words outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                        to={`/company/recruiters/${recruiter.id}`}
                      >
                        {recruiter.fullName}
                      </Link>
                      <p className="text-sm break-all text-muted-foreground">
                        {recruiter.email}
                      </p>
                      <p className="text-sm break-words">
                        {recruiter.membership.employeeCode} ·{' '}
                        {recruiter.membership.jobTitle}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-fit rounded-md border px-2.5 py-1 text-xs font-medium ${recruiterReadinessClass(
                      recruiter,
                    )}`}
                  >
                    {recruiterReadiness(recruiter)}
                  </span>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/company/recruiters/${recruiter.id}`}>
                      Chi tiết
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
            <div className="[&>div]:border-t-0">
              <Pager
                onPageChange={setPage}
                pagination={data.pagination}
                unit="Recruiter"
              />
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

export default CompanyRecruiters
