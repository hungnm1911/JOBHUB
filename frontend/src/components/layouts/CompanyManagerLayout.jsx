import { Outlet } from 'react-router-dom'

function CompanyManagerLayout() {
  return (
    <div
      className="cm-workspace mx-auto w-full min-w-0 max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8"
      data-area="company-manager"
    >
      <Outlet />
    </div>
  )
}

export default CompanyManagerLayout
