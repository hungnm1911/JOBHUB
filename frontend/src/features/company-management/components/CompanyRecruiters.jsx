import { useMemo } from 'react'
import { Link } from 'react-router-dom'

import { listCompanyRecruitersApi } from '@/apis/company-recruiter.api'
import {
  ErrorState,
  ListSkeleton,
  Pager,
  StateMessage,
} from '@/components/common/ListStates'
import PageHeader from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/Input'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import {
  toListQuery,
  useDebouncedValue,
  useListSearch,
  useResource,
} from '@/features/recruiter-workspace/public'
import { COMPANY_MEMBER_STATUS } from '@/utils/constant'

import { recruiterReadiness } from '../utils'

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
      <PageHeader
        actions={
          <Button asChild>
            <Link to="/company/recruiters/new">Tạo Recruiter</Link>
          </Button>
        }
        description="Quản lý tài khoản và tư cách nhân viên tuyển dụng của công ty."
        title="Recruiter"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>Tìm tên, email, mã nhân viên hoặc chức danh</span>
          <Input
            onChange={(e) => setFilters({ q: e.target.value })}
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
      </div>
      <section aria-label="Recruiter của công ty">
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
          <div className="space-y-3">
            <ul className="space-y-3">
              {data.recruiters.map((recruiter) => (
                <li
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-l-4 border-l-primary/70 bg-card p-5 shadow-xs transition-all hover:border-primary/45 hover:shadow-md"
                  key={recruiter.id}
                >
                  <div className="min-w-0 space-y-1">
                    <Link
                      className="font-semibold break-words hover:text-primary"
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
                    <p className="text-sm text-muted-foreground">
                      {recruiterReadiness(recruiter)}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/company/recruiters/${recruiter.id}`}>
                      Chi tiết
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
            <div className="overflow-hidden rounded-xl border bg-card [&>div]:border-t-0">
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
