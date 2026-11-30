import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'

import AppFooter from '@/components/common/AppFooter'
import AppHeader from '@/components/common/AppHeader'
import FlashMessage from '@/components/common/FlashMessage'
import UnsavedChangesProvider from '@/components/common/UnsavedChangesProvider'
import HeaderAccountMenu from '@/features/authentication/components/HeaderAccountMenu'
import useSessionViewer from '@/features/authentication/hooks/useSessionViewer'
import { ConnectedRecruiterHeaderActions } from '@/features/recruiter-workspace/components/RecruiterHeaderActions'
import { cn } from '@/lib/utils'
import { USER_ROLE } from '@/utils/constant'

function RootLayout() {
  const location = useLocation()
  const viewer = useSessionViewer()
  const isAccountActivationFlow = location.pathname === '/activate-recruiter'
  const isCandidate = !isAccountActivationFlow && viewer.resolved && viewer.role === USER_ROLE.CANDIDATE
  const isFullBleedWorkspace = location.pathname.startsWith('/candidate/messages')
  const isCompanyWorkspace = location.pathname.startsWith('/company/')
  const isRecruiter = !isAccountActivationFlow && viewer.isRecruiter
  const isCompanyManager = !isAccountActivationFlow && viewer.isCompanyManager

  return (
    <UnsavedChangesProvider>
      <div
        className={cn(
          'flex flex-col bg-background',
          isFullBleedWorkspace ? 'h-svh overflow-hidden' : 'min-h-svh',
        )}
        data-area={isRecruiter ? 'recruiter' : isCompanyManager ? 'company-manager' : undefined}
      >
        <ScrollRestoration />
        <AppHeader
          accountArea={isAccountActivationFlow ? null : <HeaderAccountMenu />}
          headerActions={isRecruiter ? <ConnectedRecruiterHeaderActions /> : null}
          homeTo={isCompanyWorkspace && !isCompanyManager ? '/company/jobs' : '/'}
          showDiscoveryAction={!isCompanyWorkspace && viewer.role !== USER_ROLE.COMPANY_STAFF}
          isCandidate={isCandidate}
          isCompanyManager={isCompanyManager}
          isRecruiter={isRecruiter}
        />

        <FlashMessage />

        <main
          className={cn(
            'flex flex-1',
            isFullBleedWorkspace && 'min-h-0 overflow-hidden',
          )}
        >
          <Outlet />
        </main>

        {!isFullBleedWorkspace && <AppFooter isCompanyManager={isCompanyManager} isRecruiter={isRecruiter} showDiscoveryLinks={viewer.role !== USER_ROLE.COMPANY_STAFF} />}
      </div>
    </UnsavedChangesProvider>
  )
}

export default RootLayout
