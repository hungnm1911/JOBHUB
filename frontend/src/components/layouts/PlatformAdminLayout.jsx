import {
  Building2,
  BriefcaseBusiness,
  LayoutDashboard,
  Users,
  Shapes,
  Megaphone,
  ChartNoAxesCombined,
  ClipboardCheck,
  ChevronRight,
} from 'lucide-react'
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
} from 'react-router-dom'
import HeaderAccountMenu from '@/features/authentication/components/HeaderAccountMenu'
import { AdminNotificationBell } from '@/features/admin-management/public'
import FlashMessage from '@/components/common/FlashMessage'
import { cn } from '@/lib/utils'

const adminNavigation = [
  {
    to: '/admin',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    end: true,
    section: 'Điều hành',
  },
  {
    to: '/admin/company-registrations',
    label: 'Xét duyệt doanh nghiệp',
    icon: ClipboardCheck,
    section: 'Điều hành',
  },
  {
    to: '/admin/companies',
    label: 'Doanh nghiệp',
    icon: Building2,
    section: 'Quản lý',
  },
  {
    to: '/admin/accounts',
    label: 'Tài khoản',
    icon: Users,
    section: 'Quản lý',
  },
  {
    to: '/admin/categories',
    label: 'Danh mục nghề nghiệp',
    icon: Shapes,
    section: 'Quản lý',
  },
  {
    to: '/admin/announcements',
    label: 'Thông báo hệ thống',
    icon: Megaphone,
    section: 'Nền tảng',
  },
  {
    to: '/admin/statistics',
    label: 'Thống kê',
    icon: ChartNoAxesCombined,
    section: 'Nền tảng',
  },
]
function PlatformAdminLayout() {
  const { pathname } = useLocation()
  const active = adminNavigation.find((item) =>
    item.end ? pathname === item.to : pathname.startsWith(item.to),
  )
  return (
    <div className="admin-shell" data-area="platform-admin">
      <ScrollRestoration />
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <BriefcaseBusiness aria-hidden="true" className="size-5" />
          </span>
          <span>
            <span className="block text-xl font-semibold tracking-tight">
              JOBHUB
            </span>
            <span className="mt-0.5 block text-xs text-hero-muted">
              Platform Admin
            </span>
          </span>
        </Link>
        <nav aria-label="Điều hướng quản trị" className="admin-navigation">
          {['Điều hành', 'Quản lý', 'Nền tảng'].map((section) => (
            <div className="admin-nav-group" key={section}>
              <p className="admin-nav-label">{section}</p>
              <div className="flex flex-wrap gap-1 lg:flex-col">
                {adminNavigation
                  .filter((item) => item.section === section)
                  .map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      className={({ isActive }) =>
                        cn(
                          'admin-nav-link',
                          isActive && 'admin-nav-link-active',
                        )
                      }
                      end={end}
                      key={to}
                      to={to}
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-[18px] shrink-0"
                      />
                      <span>{label}</span>
                    </NavLink>
                  ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <span className="flex size-8 items-center justify-center rounded-lg border border-hero-foreground/15">
            <BriefcaseBusiness aria-hidden="true" className="size-4" />
          </span>
          <div>
            <p className="text-xs font-medium">Quản trị nền tảng</p>
            <p className="mt-1 text-xs text-hero-muted">JOBHUB Workspace</p>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="admin-topbar">
          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-2 text-sm"
          >
            <Link
              className="hidden text-muted-foreground hover:text-primary sm:inline"
              to="/admin"
            >
              Không gian quản trị
            </Link>
            <ChevronRight
              aria-hidden="true"
              className="hidden size-3.5 text-muted-foreground sm:block"
            />
            <span className="truncate font-medium">
              {active?.label ?? 'Thông báo của bạn'}
            </span>
          </nav>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <AdminNotificationBell />
            <span className="hidden h-6 border-l sm:block" />
            <HeaderAccountMenu />
          </div>
        </header>
        <FlashMessage />
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
export default PlatformAdminLayout
