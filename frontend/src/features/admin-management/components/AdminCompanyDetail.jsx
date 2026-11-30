import { Link } from 'react-router-dom'
import {
  getAdminCompanyApi,
  listAdminRecruitersApi,
} from '@/apis/platform-admin.api'
import CompanyProfileCard from '@/components/common/CompanyProfileCard'
import PageHeader from '@/components/common/PageHeader'
import AdminTerminateCompany from './AdminTerminateCompany'
import {
  USER_STATUS,
  COMPANY_MEMBER_STATUS,
  COMPANY_OPERATIONAL_STATUS,
} from '@/utils/constant'
import useAdminResource from '../hooks/useAdminResource'
import useAdminList from '../hooks/useAdminList'
import {
  AdminDetails,
  AdminState,
  AdminStatus,
  AdminTable,
  AdminToolbar,
  AdminSelect,
  AdminPager,
} from './AdminUi'
const spec = {
  q: 'text',
  limit: ['20', '10', '50', '100'],
  sort: ['-createdAt', 'createdAt', 'fullName', 'email'],
  userStatus: ['', ...Object.values(USER_STATUS)],
  membershipStatus: ['', ...Object.values(COMPANY_MEMBER_STATUS)],
}
function CompanyRecruiterList({ companyId }) {
  const { resource, search, setFilters, setPage } = useAdminList(
    spec,
    listAdminRecruitersApi,
    { companyId },
  )
  const items = resource.data?.recruiters ?? []
  return (
    <section className="space-y-4">
      <h2 className="font-semibold">Recruiter thuộc doanh nghiệp</h2>
      <AdminToolbar {...{ search, setFilters }} reload={resource.reload}>
        <AdminSelect
          label="Trạng thái User"
          value={search.userStatus}
          onChange={(userStatus) => setFilters({ userStatus })}
          options={[
            ['', 'Tất cả'],
            ...Object.values(USER_STATUS).map((v) => [v, v]),
          ]}
        />
        <AdminSelect
          label="Membership"
          value={search.membershipStatus}
          onChange={(membershipStatus) => setFilters({ membershipStatus })}
          options={[
            ['', 'Tất cả'],
            ...Object.values(COMPANY_MEMBER_STATUS).map((v) => [v, v]),
          ]}
        />
        <AdminSelect
          label="Sắp xếp"
          value={search.sort}
          onChange={(sort) => setFilters({ sort })}
          options={[
            ['-createdAt', 'Mới nhất'],
            ['createdAt', 'Cũ nhất'],
            ['fullName', 'Tên A–Z'],
            ['email', 'Email A–Z'],
          ]}
        />
      </AdminToolbar>
      <AdminState resource={resource}>
        <AdminTable
          headers={['Recruiter', 'Mã nhân viên', 'User', 'Membership']}
          empty={!items.length}
        >
          {items.map((item) => (
            <tr key={item.id}>
              <td className="px-5 py-4">
                <Link
                  className="text-primary"
                  to={`/admin/accounts/${item.id}`}
                >
                  {item.fullName}
                </Link>
                <p className="text-xs text-muted-foreground">{item.email}</p>
              </td>
              <td className="px-5 py-4">{item.membership.employeeCode}</td>
              <td className="px-5 py-4">
                <AdminStatus value={item.status} />
              </td>
              <td className="px-5 py-4">
                <AdminStatus value={item.membership.status} />
              </td>
            </tr>
          ))}
        </AdminTable>
        <AdminPager
          pagination={resource.data?.pagination}
          onPageChange={setPage}
        />
      </AdminState>
    </section>
  )
}
function AdminCompanyDetail({ companyId }) {
  const resource = useAdminResource(getAdminCompanyApi, companyId)
  const company = resource.data?.company
  const manager = resource.data?.manager
  return (
    <div className="space-y-6">
      <Link className="text-sm text-primary" to="/admin/companies">
        ← Doanh nghiệp
      </Link>
      <PageHeader
        title={company?.name ?? 'Hồ sơ doanh nghiệp'}
        description="Thông tin hiện tại và nhân sự tuyển dụng của doanh nghiệp."
      />
      <AdminState resource={resource}>
        {company && (
          <>
            <div className="flex flex-wrap gap-2">
              <AdminStatus value={company.approvalStatus} />
              <AdminStatus
                value={company.operationalStatus}
                label={
                  company.operationalStatus ===
                  COMPANY_OPERATIONAL_STATUS.LOCKED
                    ? 'Đã chấm dứt'
                    : undefined
                }
              />
              {company.submittedAt && (
                <Link
                  className="ml-3 text-sm text-primary"
                  to={`/admin/company-registrations/${companyId}`}
                >
                  Xem hồ sơ xét duyệt →
                </Link>
              )}
            </div>
            <div className="admin-panel admin-profile">
              <CompanyProfileCard profile={company} presentation="review" />
            </div>
            <section className="space-y-4 admin-panel p-6">
              <h2 className="font-semibold">Company Manager</h2>
              <AdminDetails
                items={[
                  [
                    'Đại diện',
                    <Link
                      className="text-primary"
                      to={`/admin/accounts/${manager.id}`}
                    >
                      {manager.fullName}
                    </Link>,
                  ],
                  ['Email', manager.email],
                  ['User', <AdminStatus value={manager.status} />],
                  [
                    'Tài khoản Company',
                    <Link
                      className="text-primary"
                      to={`/admin/accounts?companyId=${companyId}`}
                    >
                      Xem tất cả →
                    </Link>,
                  ],
                ]}
              />
            </section>
            <CompanyRecruiterList companyId={companyId} />
            <AdminTerminateCompany
              company={company}
              manager={manager}
              disabled={resource.refreshing}
              onComplete={resource.reload}
            />
          </>
        )}
      </AdminState>
    </div>
  )
}
export default AdminCompanyDetail
