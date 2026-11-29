import { lazy, Suspense } from 'react'
import {
  Users,
  Building2,
  BriefcaseBusiness,
  FileStack,
  RefreshCw,
  Clock3,
  ChartNoAxesCombined,
} from 'lucide-react'
import PageHeader from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { getPlatformStatisticsApi } from '@/apis/platform-admin.api'
import useAdminResource from '../hooks/useAdminResource'
import { AdminState } from './AdminUi'
import AdminMetricCard from './AdminMetricCard'
const AdminStatisticsCharts = lazy(() => import('./AdminStatisticsCharts'))
function AdminStatistics() {
  const resource = useAdminResource(getPlatformStatisticsApi)
  const stats = resource.data?.statistics
  return (
    <div className="space-y-7">
      <PageHeader
        title="Thống kê nền tảng"
        description="Một góc nhìn tổng thể về người dùng và hoạt động trên JOBHUB."
        actions={
          <Button
            disabled={resource.refreshing}
            onClick={resource.reload}
            variant="outline"
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${resource.refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`}
            />
            Làm mới dữ liệu
          </Button>
        }
      />
      <AdminState resource={resource}>
        {stats && (
          <>
            <div className="grid min-w-0 grid-cols-2 gap-4 xl:grid-cols-4">
              <AdminMetricCard
                title="Tổng tài khoản"
                value={stats.users.total}
                description="Tất cả vai trò trên nền tảng"
                icon={Users}
              />
              <AdminMetricCard
                title="Doanh nghiệp"
                value={stats.companies.total}
                description="Bao gồm hồ sơ đang là bản nháp"
                icon={Building2}
              />
              <AdminMetricCard
                title="Job tuyển dụng"
                value={stats.jobs.total}
                description="Tổng Job ở mọi trạng thái"
                icon={BriefcaseBusiness}
              />
              <AdminMetricCard
                title="Hồ sơ ứng tuyển"
                value={stats.applications.total}
                description="Tổng Application đã được tạo"
                icon={FileStack}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-y py-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <ChartNoAxesCombined aria-hidden="true" className="size-4" />
                Phân bố dữ liệu hiện tại
              </span>
              <span className="flex items-center gap-2">
                <Clock3 aria-hidden="true" className="size-3.5" />
                Cập nhật {new Date(stats.generatedAt).toLocaleString('vi-VN')}
              </span>
            </div>
            <Suspense
              fallback={
                <div
                  role="status"
                  className="admin-panel p-8 text-sm text-muted-foreground"
                >
                  Đang tải biểu đồ…
                </div>
              }
            >
              <AdminStatisticsCharts stats={stats} />
            </Suspense>
            <p className="text-xs leading-5 text-muted-foreground">
              Các số liệu được tổng hợp tại thời điểm tải. Làm mới để xem dữ
              liệu mới nhất.
            </p>
          </>
        )}
      </AdminState>
    </div>
  )
}
export default AdminStatistics
