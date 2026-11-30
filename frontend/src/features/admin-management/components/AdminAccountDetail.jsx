import { Link } from 'react-router-dom'
import { getAdminAccountApi } from '@/apis/platform-admin.api'
import PageHeader from '@/components/common/PageHeader'
import { COMPANY_MEMBER_ROLE } from '@/utils/constant'
import AdminTerminateAccount from './AdminTerminateAccount'
import useAdminResource from '../hooks/useAdminResource'
import { AdminDetails, AdminState, AdminStatus } from './AdminUi'
function AdminAccountDetail({ userId }) {
  const resource = useAdminResource(getAdminAccountApi, userId)
  const account = resource.data?.account
  return (
    <div className="space-y-6">
      <Link className="text-sm text-primary" to="/admin/accounts">
        ← Tài khoản
      </Link>
      <PageHeader
        title={account?.fullName ?? 'Chi tiết tài khoản'}
        description={account?.email}
      />
      <AdminState resource={resource}>
        {account && (
          <>
            <section className="space-y-5 admin-panel p-6">
              <h2 className="font-semibold">Tài khoản nền tảng</h2>
              <AdminDetails
                items={[
                  ['Họ tên', account.fullName],
                  ['Email', account.email],
                  ['Vai trò', <AdminStatus value={account.actorType} />],
                  ['Trạng thái User', <AdminStatus value={account.status} />],
                  [
                    'Email xác thực',
                    account.emailVerifiedAt
                      ? new Date(account.emailVerifiedAt).toLocaleString(
                          'vi-VN',
                        )
                      : 'Chưa xác thực',
                  ],
                  [
                    'Thiết lập mật khẩu',
                    account.mustChangePassword ? 'Cần hoàn tất' : 'Đã hoàn tất',
                  ],
                ]}
              />
            </section>
            {account.membership && (
              <section className="space-y-5 admin-panel p-6">
                <h2 className="font-semibold">Membership doanh nghiệp</h2>
                <AdminDetails
                  items={[
                    [
                      'Vai trò trong Company',
                      <AdminStatus value={account.membership.role} />,
                    ],
                    [
                      'Trạng thái membership',
                      <AdminStatus value={account.membership.status} />,
                    ],
                    ['Mã nhân viên', account.membership.employeeCode],
                    ['Chức danh', account.membership.jobTitle],
                    [
                      'Company',
                      <Link
                        className="text-primary"
                        to={`/admin/companies/${account.membership.companyId}`}
                      >
                        Xem doanh nghiệp →
                      </Link>,
                    ],
                  ]}
                />
                <p className="text-sm text-muted-foreground">
                  Trạng thái tài khoản và membership là hai trạng thái độc lập.
                </p>
              </section>
            )}
            {account.membership?.role ===
              COMPANY_MEMBER_ROLE.COMPANY_MANAGER && (
              <p className="rounded-lg border bg-card p-5 text-sm">
                Vòng đời Manager được quản lý qua{' '}
                <Link
                  className="text-primary"
                  to={`/admin/companies/${account.membership.companyId}`}
                >
                  doanh nghiệp
                </Link>
                .
              </p>
            )}
            <AdminTerminateAccount
              account={account}
              disabled={resource.refreshing}
              onComplete={resource.reload}
            />
          </>
        )}
      </AdminState>
    </div>
  )
}
export default AdminAccountDetail
