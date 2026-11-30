import AdminNotifications from '@/features/admin-management/components/AdminNotifications'
import CompanyPageHeader from '@/features/company-management/components/CompanyPageHeader'
import useSessionViewer from '@/features/authentication/hooks/useSessionViewer'
function CompanyNotificationsPage() {
  const viewer = useSessionViewer()
  return (
    <AdminNotifications
      headerComponent={CompanyPageHeader}
      isManager
      key={viewer.userId}
    />
  )
}
export default CompanyNotificationsPage
