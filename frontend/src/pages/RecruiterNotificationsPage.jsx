import { BellRing } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { BlurFade } from '@/components/ui/blur-fade'
import RecruiterNotificationList from '@/features/recruiter-workspace/components/RecruiterNotificationList'
import RecruiterPageHeader from '@/features/recruiter-workspace/components/RecruiterPageHeader'
import useRecruiterNotifications from '@/features/recruiter-workspace/hooks/useRecruiterNotifications'
import {
  getRecruiterNotificationDestination,
  readNotificationSearch,
  toNotificationSearchParams,
} from '@/features/recruiter-workspace/notification-utils'

function RecruiterNotificationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { refreshUnreadCount } = useOutletContext()
  const navigate = useNavigate()
  const search = useMemo(() => readNotificationSearch(searchParams), [searchParams])
  const { notifications, pagination, loading, error, reload, markOpened } =
    useRecruiterNotifications(search)
  const [busyId, setBusyId] = useState(null)

  // Filter changes replace history and return to page 1; paging adds a history entry.
  const changeFilters = (patch) =>
    setSearchParams(toNotificationSearchParams({ ...search, ...patch, page: 1 }), { replace: true })

  const handleOpen = async (notification) => {
    const destination = getRecruiterNotificationDestination(notification)
    setBusyId(notification.id)
    try {
      if (!notification.readAt) {
        await markOpened(notification.id)
        refreshUnreadCount()
      }
      if (destination) navigate(destination)
    } catch {
      toast.error('Không mở được thông báo. Vui lòng thử lại.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      <BlurFade duration={0.3}>
        <RecruiterPageHeader
          breadcrumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Thông báo' }]}
          description="Theo dõi cập nhật mới về hồ sơ ứng tuyển, lịch phỏng vấn, tin nhắn và lời mời"
          leading={
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-amber-200/80 bg-amber-50 text-amber-700 shadow-2xs">
              <BellRing aria-hidden="true" className="size-6" />
            </span>
          }
          title="Thông báo"
        />
      </BlurFade>
      <RecruiterNotificationList
        busyId={busyId}
        error={error}
        loading={loading}
        notifications={notifications}
        onClearFilters={() => setSearchParams(new URLSearchParams())}
        onOpen={handleOpen}
        onPageChange={(page) => setSearchParams(toNotificationSearchParams({ ...search, page }))}
        onRetry={reload}
        onSearchChange={changeFilters}
        pagination={pagination}
        search={search}
      />
    </div>
  )
}

export default RecruiterNotificationsPage
