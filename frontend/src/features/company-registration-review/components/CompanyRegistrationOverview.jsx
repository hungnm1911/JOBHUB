import {
  ArrowUpRight,
  ClipboardCheck,
  Building2,
  Clock3,
  CircleCheck,
  Megaphone,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHeader from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import {
  getRegistrationSummaryApi,
  listCompanyRegistrationsApi,
} from '@/apis/platform-admin.api'
import {
  AdminState,
  AdminTable,
  AdminMetricCard,
  useAdminResource,
} from '@/features/admin-management/public'
import {
  REGISTRATION_STAGE_META,
  REGISTRATION_STAGE_ORDER,
  formatDateTime,
} from '../utils'

function CompanyRegistrationOverview({ listPath, detailPath, accountPanel }) {
  const summary = useAdminResource(getRegistrationSummaryApi)
  const pending = useAdminResource(listCompanyRegistrationsApi, {
    approvalStatus: 'PENDING',
    sort: 'submittedAt',
    limit: 5,
  })
  const counts = summary.data?.summary
  return (
    <div className="space-y-7">
      <PageHeader
        title="Bàn điều hành"
        description="Chào mừng trở lại. Cùng quản lý và vận hành nền tảng JOBHUB."
        actions={
          accountPanel ?? (
            <Button asChild>
              <Link to={listPath('pending')}>
                <ClipboardCheck aria-hidden="true" className="size-4" />
                Xét duyệt hồ sơ
              </Link>
            </Button>
          )
        }
      />
      <AdminState resource={summary}>
        {counts && (
          <>
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <AdminMetricCard
                title="Hồ sơ đã gửi"
                value={counts.total}
                description="Tổng hồ sơ được gửi xét duyệt"
                icon={Building2}
              />
              <AdminMetricCard
                title="Đang chờ duyệt"
                value={counts.pending}
                description="Cần quyết định từ quản trị viên"
                icon={ClipboardCheck}
              />
              <AdminMetricCard
                title="Chờ kích hoạt"
                value={counts.awaitingConfirmation}
                description="Đã duyệt, chờ Manager xác nhận"
                icon={Clock3}
              />
              <AdminMetricCard
                title="Đang hoạt động"
                value={counts.active}
                description="Doanh nghiệp đã được kích hoạt"
                icon={CircleCheck}
              />
            </div>
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/15 bg-primary/[0.035] px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ClipboardCheck aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">
                    {counts.pending
                      ? `${counts.pending} hồ sơ đang chờ quyết định`
                      : 'Hàng đợi xét duyệt đã được xử lý'}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Ưu tiên hồ sơ gửi sớm để doanh nghiệp sớm bắt đầu tuyển
                    dụng.
                  </p>
                </div>
              </div>
              <Link
                className="inline-flex items-center gap-2 text-sm font-medium text-primary"
                to={listPath('pending')}
              >
                Đến hàng đợi
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </section>
          </>
        )}
      </AdminState>
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="admin-panel-title">Hồ sơ chờ lâu nhất</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              5 hồ sơ gửi sớm nhất đang chờ xét duyệt
            </p>
          </div>
          <Link
            className="inline-flex items-center gap-1 text-sm font-medium text-primary"
            to={listPath('pending')}
          >
            Xem tất cả
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <AdminState resource={pending}>
          <AdminTable
            headers={['Doanh nghiệp', 'Manager đại diện', 'Ngày gửi', 'Hồ sơ']}
            empty={!pending.data?.companyRegistrations.length}
          >
            {pending.data?.companyRegistrations.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-secondary text-primary">
                      <Building2 aria-hidden="true" className="size-4" />
                    </span>
                    <div>
                      <p className="font-medium">{item.companyName}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        MSDN {item.businessRegistrationNumber}
                      </p>
                    </div>
                  </div>
                </td>
                <td>
                  {item.manager.fullName}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.manager.email}
                  </p>
                </td>
                <td>{formatDateTime(item.submittedAt)}</td>
                <td>
                  <Link className="text-primary" to={detailPath(item.id)}>
                    Xét duyệt →
                  </Link>
                </td>
              </tr>
            ))}
          </AdminTable>
        </AdminState>
      </section>
      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <section className="admin-panel p-5">
          <h2 className="admin-panel-title">Tình trạng xét duyệt</h2>
          <AdminState resource={summary}>
            {counts && (
              <div className="mt-4 flex flex-wrap gap-3">
                {REGISTRATION_STAGE_ORDER.filter(
                  (key) => key !== 'pending',
                ).map((key) => (
                  <Link
                    className="flex flex-1 items-center justify-between gap-3 rounded-lg bg-secondary/60 px-3 py-3 text-xs hover:bg-secondary"
                    key={key}
                    to={listPath(key)}
                  >
                    <span className="text-muted-foreground">
                      {REGISTRATION_STAGE_META[key].label}
                    </span>
                    <strong className="text-sm tabular-nums">
                      {counts[key]}
                    </strong>
                  </Link>
                ))}
              </div>
            )}
          </AdminState>
        </section>
        <section className="admin-panel flex items-start gap-4 p-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Megaphone aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h2 className="admin-panel-title">Kết nối toàn nền tảng</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Gửi thông tin quan trọng đến các tài khoản đang hoạt động.
            </p>
            <Link
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary"
              to="/admin/announcements"
            >
              Soạn thông báo
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
export default CompanyRegistrationOverview
