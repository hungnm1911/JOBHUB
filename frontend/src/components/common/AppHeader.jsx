import { MessageSquare } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import HeaderNotificationsMenu from '@/features/candidate-notifications/components/HeaderNotificationsMenu'
import { cn } from '@/lib/utils'

const CANDIDATE_PRIMARY_NAV_LINKS = Object.freeze([
  { to: '/jobs', label: 'Tìm việc làm' },
  { to: '/candidate/ai-jobs', label: 'Gợi ý việc làm', ai: true },
  { to: '/candidate/cvs', label: 'Quản lý CV' },
  { to: '/candidate/applications', label: 'Đơn ứng tuyển' },
  { to: '/candidate/invitations', label: 'Lời mời ứng tuyển' },
])

const RECRUITER_NAV_LINKS = Object.freeze([
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/recruiter/jobs', label: 'Job phụ trách chính' },
  { to: '/recruiter/participating', label: 'Job tôi tham gia' },
  { to: '/recruiter/my-applications', label: 'Hồ sơ của tôi' },
  { to: '/recruiter/invitations', label: 'Lời mời đã gửi' },
  { to: '/recruiter/candidates', label: 'Săn ứng viên' },
])

const COMPANY_MANAGER_NAV_LINKS = Object.freeze([
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/company/jobs', label: 'Job tuyển dụng' },
  { to: '/company/recruiters', label: 'Đội tuyển dụng' },
  { to: '/company/profile', label: 'Hồ sơ công ty' },
])

// `headerActions` renders after the account menu (recruiter messages and notifications).
function AppHeader({
  accountArea,
  headerActions = null,
  isCandidate = false,
  isRecruiter = false,
  isCompanyManager = false,
  homeTo = '/',
  showDiscoveryAction = true,
}) {
  const navLinkClass = ({ isActive }, visibleOnMobile = false) =>
    cn(
      'shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1.5 font-semibold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring xl:inline-flex',
      visibleOnMobile ? 'inline-flex' : 'hidden',
      isActive && 'bg-primary/8 text-primary hover:text-primary',
    )

  const recruiterNavLinkClass = ({ isActive }) =>
    cn(
      'hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-[13px] font-semibold text-muted-foreground transition-colors outline-none hover:bg-secondary/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex xl:px-2.5 xl:text-sm',
      isActive &&
        'bg-primary/10 text-primary hover:bg-primary/12 hover:text-primary',
    )

  const iconLinkClass = ({ isActive }) =>
    cn(
      'relative inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
      isActive &&
        'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary',
    )

  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6">
        <Link
          className="inline-flex shrink-0 items-center gap-1.5 rounded-sm text-xl font-extrabold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
          to={homeTo}
        >
          JOBHUB
          <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
        </Link>

        <nav
          aria-label="Điều hướng chính"
          className={cn(
            'flex min-w-0 items-center gap-1.5 text-sm sm:gap-2.5',
            isCompanyManager && 'flex-1',
          )}
        >
          {isCandidate &&
            CANDIDATE_PRIMARY_NAV_LINKS.map((item) => (
              <NavLink
                className={(state) => navLinkClass(state, item.to === '/jobs')}
                key={item.to}
                to={item.to}
              >
                {item.label}
                {item.ai && (
                  <Badge className="rounded-sm border-0 px-1.5 font-bold">
                    AI
                  </Badge>
                )}
              </NavLink>
            ))}

          {isRecruiter &&
            RECRUITER_NAV_LINKS.map((item) => (
              <NavLink
                className={recruiterNavLinkClass}
                end={item.end}
                key={item.to}
                to={item.to}
              >
                {item.label}
              </NavLink>
            ))}

          {isCompanyManager &&
            COMPANY_MANAGER_NAV_LINKS.map((item) => (
              <NavLink
                className={(state) =>
                  cn(recruiterNavLinkClass(state), 'lg:hidden xl:inline-flex')
                }
                end={item.end}
                key={item.to}
                to={item.to}
              >
                {item.label}
              </NavLink>
            ))}

          {!isCandidate &&
            !isRecruiter &&
            !isCompanyManager &&
            showDiscoveryAction && (
              <Button asChild size="sm" className="shrink-0 font-semibold">
                <Link to="/jobs">Tìm việc làm</Link>
              </Button>
            )}

          {isCompanyManager ? (
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {accountArea}
              {headerActions}
            </div>
          ) : (
            <>
              {accountArea}
              {headerActions}
            </>
          )}

          {isCandidate && (
            <div className="flex shrink-0 items-center gap-1 border-l pl-2 sm:pl-3">
              <NavLink
                aria-label="Tin nhắn"
                className={iconLinkClass}
                title="Tin nhắn"
                to="/candidate/messages"
              >
                <MessageSquare aria-hidden="true" className="size-[18px]" />
              </NavLink>
              <HeaderNotificationsMenu />
            </div>
          )}
        </nav>
      </div>
      {isRecruiter && (
        <nav
          aria-label="Điều hướng nhà tuyển dụng trên màn hình nhỏ"
          className="mx-auto flex max-w-6xl gap-x-2 overflow-x-auto border-t px-4 py-2 text-sm font-semibold sm:px-6 lg:hidden"
        >
          {RECRUITER_NAV_LINKS.map((item) => (
            <NavLink
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-9 shrink-0 items-center rounded-md px-2.5 whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-secondary/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                  isActive &&
                    'bg-primary/10 text-primary hover:bg-primary/12 hover:text-primary',
                )
              }
              end={item.end}
              key={item.to}
              to={item.to}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
      {isCompanyManager && (
        <nav
          aria-label="Điều hướng Company Manager trên mobile"
          className="mx-auto flex max-w-6xl items-center justify-between gap-1 overflow-x-auto border-t px-4 py-2 text-sm font-semibold sm:px-6 xl:hidden"
        >
          {COMPANY_MANAGER_NAV_LINKS.map((item) => (
            <NavLink
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-10 shrink-0 items-center rounded-md px-3 whitespace-nowrap text-muted-foreground outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring',
                  isActive && 'bg-primary/10 text-primary',
                )
              }
              end={item.end}
              key={item.to}
              to={item.to}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  )
}

export default AppHeader
