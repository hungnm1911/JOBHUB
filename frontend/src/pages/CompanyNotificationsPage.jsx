import AdminNotifications from '@/features/admin-management/components/AdminNotifications'
import CompanyPageHeader from '@/features/company-management/components/CompanyPageHeader'
import useSessionViewer from '@/features/authentication/hooks/useSessionViewer'
import { useSearchParams } from 'react-router-dom'
import PrimaryRecoveryModal from '@/features/company-management/components/PrimaryRecoveryModal'
function CompanyNotificationsPage() {
  const viewer = useSessionViewer()
  const [params, setParams] = useSearchParams()
  const notificationId = params.get('recovery')
  return (
    <>
    <AdminNotifications
      headerComponent={CompanyPageHeader}
      isManager
      key={viewer.userId}
    />
    {notificationId && (
      <PrimaryRecoveryModal
        key={notificationId}
        notificationId={notificationId}
        onClose={() => {
          setParams((current) => {
            const next = new URLSearchParams(current)
            next.delete('recovery')
            return next
          }, { replace: true })
        }}
      />
    )}
    </>
  )
}
export default CompanyNotificationsPage
