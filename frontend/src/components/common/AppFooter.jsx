import { Link } from 'react-router-dom'

const footerColumns = [
  {
    title: 'Dành cho ứng viên',
    links: [
      { to: '/jobs', label: 'Tìm việc làm' },
      { to: '/register/candidate', label: 'Đăng ký tài khoản ứng viên' },
      { to: '/login', label: 'Đăng nhập' },
    ],
  },
  {
    title: 'Nhà tuyển dụng',
    links: [
      { to: '/register/company', label: 'Đăng ký doanh nghiệp' },
      { to: '/login', label: 'Đăng nhập doanh nghiệp' },
    ],
  },
]

const footerLabels = [
  'Điều khoản sử dụng',
  'Chính sách bảo mật',
  'Trung tâm trợ giúp',
]

function AppFooter({
  isCompanyManager = false,
  isRecruiter = false,
  showDiscoveryLinks = true,
}) {
  if (isRecruiter) {
    return (
      <footer className="border-t bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-sm sm:px-6">
          <Link
            className="rounded-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
            to="/"
          >
            © {new Date().getFullYear()} JOBHUB
          </Link>
          <nav
            aria-label="Điều hướng doanh nghiệp"
            className="flex flex-wrap gap-x-5 gap-y-2 text-muted-foreground"
          >
            <Link
              className="rounded-sm transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
              to="/"
            >
              Trang chủ
            </Link>
            <Link
              className="rounded-sm transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
              to="/recruiter/jobs"
            >
              Job phụ trách chính
            </Link>
            <Link
              className="rounded-sm transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
              to="/recruiter/participating"
            >
              Job tôi tham gia
            </Link>
            <Link
              className="rounded-sm transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
              to="/recruiter/my-applications"
            >
              Hồ sơ của tôi
            </Link>
            <Link
              className="rounded-sm transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
              to="/recruiter/invitations"
            >
              Lời mời đã gửi
            </Link>
            <Link
              className="rounded-sm transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
              to="/recruiter/candidates"
            >
              Săn ứng viên
            </Link>
            <Link
              className="rounded-sm transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
              to="/recruiter/messages"
            >
              Tin nhắn
            </Link>
          </nav>
        </div>
      </footer>
    )
  }
  const columns = isCompanyManager
    ? [
        {
          title: 'Quản lý tuyển dụng',
          links: [
            { to: '/', label: 'Trang chủ quản lý' },
            { to: '/company/jobs', label: 'Job tuyển dụng' },
            {
              to: '/company/jobs?status=PENDING_APPROVAL',
              label: 'Job chờ duyệt',
            },
            { to: '/company/recruiters', label: 'Đội tuyển dụng' },
          ],
        },
        {
          title: 'Doanh nghiệp của bạn',
          links: [
            { to: '/company/profile', label: 'Hồ sơ công ty' },
            { to: '/company/recruiters/new', label: 'Thêm Recruiter' },
            { to: '/company/notifications', label: 'Thông báo' },
          ],
        },
      ]
    : footerColumns
  return (
    <footer className="bg-hero text-hero-foreground">
      <div className="mx-auto w-full max-w-6xl px-6 py-12">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-sm">
            <Link
              className="inline-flex items-center gap-1.5 text-xl font-extrabold tracking-tight"
              to="/"
            >
              JOBHUB
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-primary"
              />
            </Link>
            <p className="mt-4 text-sm leading-6 text-hero-muted">
              {isCompanyManager
                ? 'Một không gian để quản lý tuyển dụng của doanh nghiệp. Kết nối đội ngũ, kiểm soát nội dung và giữ mọi cơ hội tuyển dụng đi đúng hướng.'
                : 'JOBHUB là nền tảng tuyển dụng kết nối ứng viên với các doanh nghiệp đã được xác minh, giúp việc tìm kiếm và đăng tuyển trở nên tập trung, minh bạch.'}
            </p>
          </div>

          {columns.map((column, index) => (
            <nav
              aria-label={
                isCompanyManager && index === 0
                  ? 'Điều hướng doanh nghiệp'
                  : column.title
              }
              key={column.title}
            >
              <h2 className="text-sm font-bold uppercase tracking-wide">
                {column.title}
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-hero-muted">
                {column.links
                  .filter((link) => showDiscoveryLinks || link.to !== '/jobs')
                  .map((link) => (
                    <li key={link.label}>
                      <Link
                        className="transition-colors hover:text-hero-foreground focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-hero-foreground"
                        to={link.to}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-hero-foreground/10 pt-6 text-xs text-hero-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} JOBHUB. Bản quyền đã được bảo lưu.
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {footerLabels.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  )
}

export default AppFooter
