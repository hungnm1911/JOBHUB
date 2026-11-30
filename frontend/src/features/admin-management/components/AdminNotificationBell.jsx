import { Bell } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { getCompanyManagerNotificationMeta } from '@/features/company-management/public'
import { Link, useNavigate } from 'react-router-dom'

import {
  getOwnUnreadNotificationCountApi,
  listOwnNotificationsApi,
  openOwnNotificationApi,
} from '@/apis/notification.api'
import useSessionViewer from '@/features/authentication/hooks/useSessionViewer'
import { cn } from '@/lib/utils'
import { NOTIFICATION_READ_EVENT } from '@/utils/constant'

import useAdminResource from '../hooks/useAdminResource'

const PREVIEW_QUERY = Object.freeze({ page: 1, limit: 8, sort: '-createdAt' })

function NotificationPreview({ id, to, onClose }) {
  const navigate = useNavigate()
  const resource = useAdminResource(listOwnNotificationsApi, PREVIEW_QUERY)
  const [busy, setBusy] = useState(null)
  const [failure, setFailure] = useState('')
  const submitting = useRef(false)
  const markRead = async (item) => {
    if (submitting.current) return false
    if (item.readAt) return true
    submitting.current = true
    setBusy(item._id)
    setFailure('')
    try {
      await openOwnNotificationApi(item._id)
      window.dispatchEvent(new window.Event(NOTIFICATION_READ_EVENT))
      return true
    } catch (error) {
      setFailure(error.message)
      return false
    } finally {
      submitting.current = false
      setBusy(null)
    }
  }
  return (
    <section
      aria-label="Thông báo mới nhất"
      id={id}
      className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
    >
      <div className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Thông báo</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Cập nhật mới nhất dành cho bạn
        </p>
      </div>
      <div className="max-h-[min(26rem,60svh)] overflow-y-auto overscroll-contain">
        {resource.loading ? (
          <p
            className="px-4 py-8 text-center text-sm text-muted-foreground"
            role="status"
          >
            Đang tải thông báo…
          </p>
        ) : resource.error ? (
          <div className="space-y-3 px-4 py-8 text-center text-sm">
            <p role="alert">Không tải được thông báo.</p>
            <button
              type="button"
              onClick={resource.reload}
              className="rounded-md px-3 py-2 font-medium text-primary outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
            >
              Thử lại
            </button>
          </div>
        ) : resource.data.notifications.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Chưa có thông báo
          </p>
        ) : (
          <ul className="divide-y">
            {resource.data.notifications.map((item) => (
              <li
                key={item._id}
                data-cm-tone={getCompanyManagerNotificationMeta(item).tone}
                className={cn('px-4 py-3', !item.readAt && 'bg-primary/5')}
              >
                <div className="flex items-start gap-3">
                  <Bell
                    aria-hidden="true"
                    className="cm-accent-text mt-1 size-4 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="cm-accent-text mb-1 text-xs font-semibold">
                      {getCompanyManagerNotificationMeta(item).label}
                    </p>
                    <p className="line-clamp-3 text-sm leading-6 [overflow-wrap:anywhere]">
                      {item.content}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <time
                        dateTime={item.createdAt}
                        className="text-xs text-muted-foreground"
                      >
                        {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </time>
                      {getCompanyManagerNotificationMeta(item).to && (
                        <button
                          type="button"
                          disabled={busy !== null}
                          className="min-h-8 rounded-md px-2 text-xs font-medium text-primary outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                          onClick={async () => {
                            if (await markRead(item)) {
                              onClose()
                              navigate(
                                getCompanyManagerNotificationMeta(item).to,
                              )
                            }
                          }}
                        >
                          {getCompanyManagerNotificationMeta(item).action}
                        </button>
                      )}
                      {item.readAt ? (
                        <span className="text-xs text-muted-foreground">
                          Đã đọc
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => markRead(item)}
                          className="min-h-8 rounded-md px-2 text-xs font-medium text-primary outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                        >
                          {busy === item._id ? 'Đang mở…' : 'Đánh dấu đã đọc'}
                        </button>
                      )}
                    </div>
                  </div>
                  {!item.readAt && (
                    <span
                      aria-label="Chưa đọc"
                      className="mt-2 size-2 shrink-0 rounded-full bg-primary"
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {failure && (
        <p role="alert" className="border-t px-4 py-3 text-sm text-destructive">
          {failure}
        </p>
      )}
      <div className="border-t p-2">
        <Link
          onClick={onClose}
          to={to}
          className="flex min-h-10 items-center justify-center rounded-lg px-3 py-2 text-sm font-semibold text-primary outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
        >
          Xem tất cả thông báo
        </Link>
      </div>
    </section>
  )
}

function AdminNotificationBell({
  to = '/admin/notifications',
  iconOnly = false,
}) {
  const viewer = useSessionViewer()
  const resource = useAdminResource(
    getOwnUnreadNotificationCountApi,
    viewer.userId,
  )
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const buttonRef = useRef(null)
  const panelId = useId()
  useEffect(() => {
    if (!open) return
    const outside = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    const escape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  const count = resource.data?.unreadCount
  const label = `Thông báo${count === undefined ? '' : `, ${count} chưa đọc`}`
  const content = (
    <>
      <Bell
        aria-hidden="true"
        className={iconOnly ? 'size-[18px]' : 'size-4'}
      />
      {!iconOnly && <span className="hidden sm:inline">Thông báo</span>}
      {count > 0 && (
        <span
          aria-hidden="true"
          className={cn(
            'px-1.5 text-xs leading-5 font-semibold tabular-nums text-primary-foreground',
            iconOnly
              ? 'absolute -top-0.5 -right-1 min-w-5 rounded-full bg-destructive ring-2 ring-card'
              : 'rounded-md bg-primary',
          )}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
      {resource.error && <span aria-label="Lỗi tải số chưa đọc">!</span>}
    </>
  )
  const props = {
    'aria-label': label,
    className: cn(
      'relative inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg text-sm text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
      iconOnly ? 'size-10' : 'px-2.5',
      open && 'bg-secondary text-foreground',
    ),
    title: resource.error
      ? 'Không thể tải số thông báo, mở để thử lại'
      : 'Thông báo',
  }
  if (!iconOnly)
    return (
      <Link {...props} to={to}>
        {content}
      </Link>
    )
  return (
    <div className="relative shrink-0" ref={containerRef}>
      <button
        {...props}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        ref={buttonRef}
        onClick={() => setOpen((value) => !value)}
      >
        {content}
      </button>
      {open && (
        <NotificationPreview
          id={panelId}
          to={to}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}
export default AdminNotificationBell
