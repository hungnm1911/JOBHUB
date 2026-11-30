import { Bell, Building2, Megaphone, ArrowUpRight } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  getCompanyManagerNotificationMeta,
  companyManagerNotificationFilters,
} from '@/features/company-management/public'
import { Link, useNavigate } from 'react-router-dom'
import {
  listOwnNotificationsApi,
  openOwnNotificationApi,
} from '@/apis/notification.api'
import PageHeader from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { NOTIFICATION_TYPE, NOTIFICATION_READ_EVENT } from '@/utils/constant'
import useAdminList from '../hooks/useAdminList'
import { AdminState, AdminPager, AdminToolbar, AdminSelect } from './AdminUi'
const spec = {
  q: 'text',
  limit: ['20', '10', '50', '100'],
  readState: ['', 'UNREAD', 'READ'],
  type: ['', ...Object.values(NOTIFICATION_TYPE)],
}
function AdminNotifications({
  isManager = false,
  headerComponent: Header = PageHeader,
}) {
  const { resource, search, setFilters, setPage } = useAdminList(
    spec,
    listOwnNotificationsApi,
  )
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const submitting = useRef(false)
  const open = async (item, destination) => {
    if (submitting.current) return
    submitting.current = true
    setBusy(item._id)
    setError('')
    try {
      await openOwnNotificationApi(item._id)
      window.dispatchEvent(new window.Event(NOTIFICATION_READ_EVENT))
      resource.reload()
      if (destination) navigate(destination)
    } catch (failure) {
      setError(failure.message)
    } finally {
      submitting.current = false
      setBusy(null)
    }
  }
  return (
    <div className="space-y-6">
      <Header
        title="Thông báo của bạn"
        description={
          resource.data
            ? `${resource.data.unreadCount} thông báo chưa đọc`
            : 'Hộp thư thông báo trên JOBHUB'
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted-foreground">
          Thông tin mới từ nền tảng và hồ sơ doanh nghiệp
        </p>
        <button
          className="rounded-lg border bg-card px-3 py-2 text-xs font-medium text-primary hover:bg-secondary"
          onClick={() =>
            setFilters({
              readState: search.readState === 'UNREAD' ? '' : 'UNREAD',
            })
          }
          type="button"
        >
          {search.readState === 'UNREAD' ? 'Xem tất cả' : 'Chỉ xem chưa đọc'}
        </button>
      </div>
      <AdminToolbar {...{ search, setFilters }} reload={resource.reload}>
        <AdminSelect
          label="Trạng thái đọc"
          value={search.readState}
          onChange={(readState) => setFilters({ readState })}
          options={[
            ['', 'Tất cả'],
            ['UNREAD', 'Chưa đọc'],
            ['READ', 'Đã đọc'],
          ]}
        />
        <AdminSelect
          label="Loại thông báo"
          value={search.type}
          onChange={(type) => setFilters({ type })}
          options={[
            ['', 'Tất cả'],
            [NOTIFICATION_TYPE.PLATFORM_ANNOUNCEMENT, 'Thông báo hệ thống'],
            ...(isManager
              ? companyManagerNotificationFilters
              : [[NOTIFICATION_TYPE.COMPANY_SUBMITTED, 'Hồ sơ mới']]),
          ]}
        />
      </AdminToolbar>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <AdminState resource={resource}>
        <ul className="admin-panel divide-y">
          {resource.data?.notifications.map((item) => (
            <li
              className={`flex items-start gap-4 p-5 sm:p-6 ${
                !item.readAt ? 'bg-primary/[0.025]' : ''
              }`}
              key={item._id}
              data-cm-tone={
                isManager
                  ? getCompanyManagerNotificationMeta(item).tone
                  : undefined
              }
            >
              <span
                className={`${
                  isManager ? 'cm-icon' : 'bg-card text-primary'
                } flex size-10 shrink-0 items-center justify-center rounded-xl border`}
              >
                {item.type === NOTIFICATION_TYPE.COMPANY_SUBMITTED ? (
                  <Building2 aria-hidden="true" className="size-[18px]" />
                ) : item.type === NOTIFICATION_TYPE.PLATFORM_ANNOUNCEMENT ? (
                  <Megaphone aria-hidden="true" className="size-[18px]" />
                ) : (
                  <Bell aria-hidden="true" className="size-[18px]" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    className={
                      isManager
                        ? 'cm-accent-text flex flex-wrap items-center gap-2 text-sm font-semibold'
                        : 'text-sm font-semibold'
                    }
                  >
                    {isManager
                      ? getCompanyManagerNotificationMeta(item).label
                      : item.type === NOTIFICATION_TYPE.COMPANY_SUBMITTED
                        ? 'Hồ sơ doanh nghiệp mới'
                        : item.type === NOTIFICATION_TYPE.PLATFORM_ANNOUNCEMENT
                          ? 'Thông báo hệ thống'
                          : 'Thông báo'}
                    {isManager &&
                      getCompanyManagerNotificationMeta(item).to && (
                        <Button
                          disabled={busy !== null}
                          onClick={() =>
                            open(
                              item,
                              getCompanyManagerNotificationMeta(item).to,
                            )
                          }
                          size="sm"
                          variant="outline"
                        >
                          {getCompanyManagerNotificationMeta(item).action}
                        </Button>
                      )}
                    {!item.readAt && (
                      <span
                        className={`${
                          !isManager ? 'ml-2 ' : ''
                        }inline-block rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary`}
                      >
                        Mới
                      </span>
                    )}
                  </h2>
                  <time
                    className="text-xs text-muted-foreground"
                    dateTime={item.createdAt}
                  >
                    {new Date(item.createdAt).toLocaleString('vi-VN')}
                  </time>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere]">
                  {item.content}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  {item.type === NOTIFICATION_TYPE.COMPANY_SUBMITTED &&
                  !isManager ? (
                    <Link
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary"
                      to={`/admin/company-registrations/${item.companyId}`}
                    >
                      Mở hồ sơ xét duyệt
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {item.readAt ? 'Đã đọc' : 'Chưa đọc'}
                    </span>
                  )}
                  {!item.readAt && (
                    <Button
                      disabled={busy !== null}
                      onClick={() => open(item)}
                      size="sm"
                      variant="ghost"
                    >
                      {busy === item._id ? 'Đang mở…' : 'Đánh dấu đã đọc'}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        {!resource.data?.notifications.length && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Chưa có thông báo phù hợp.
          </p>
        )}
        <AdminPager
          pagination={resource.data?.pagination}
          onPageChange={setPage}
        />
      </AdminState>
    </div>
  )
}
export default AdminNotifications
