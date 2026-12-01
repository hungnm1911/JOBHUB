import { useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'

import AppFooter from '@/components/common/AppFooter'
import AppHeader from '@/components/common/AppHeader'
import FlashMessage from '@/components/common/FlashMessage'
import UnsavedChangesProvider from '@/components/common/UnsavedChangesProvider'
import HeaderAccountMenu from '@/features/authentication/components/HeaderAccountMenu'
import useSessionViewer from '@/features/authentication/hooks/useSessionViewer'
import { AdminNotificationBell } from '@/features/admin-management/public'
import { ConnectedRecruiterHeaderActions } from '@/features/recruiter-workspace/components/RecruiterHeaderActions'
import { cn } from '@/lib/utils'
import { USER_ROLE } from '@/utils/constant'

function RootLayout() {
  const location = useLocation()
  const mainRef = useRef(null)
  const viewer = useSessionViewer()
  const isAccountActivationFlow = location.pathname === '/activate-recruiter'
  const isCandidate =
    !isAccountActivationFlow &&
    viewer.resolved &&
    viewer.role === USER_ROLE.CANDIDATE
  const isFullBleedWorkspace = location.pathname.startsWith(
    '/candidate/messages',
  )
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
        data-area={
          isRecruiter
            ? 'recruiter'
            : isCompanyManager
              ? 'company-manager'
              : undefined
        }
      >
        <ScrollRestoration />
        {isCompanyManager && (
          <a
            className="sr-only rounded-md bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
            href="#company-main"
            onClick={(event) => {
              event.preventDefault()
              mainRef.current?.focus()
            }}
          >
            Bỏ qua tới nội dung
          </a>
        )}
        <AppHeader
          accountArea={isAccountActivationFlow ? null : <HeaderAccountMenu />}
          headerActions={
            isRecruiter ? (
              <ConnectedRecruiterHeaderActions />
            ) : isCompanyManager ? (
              <AdminNotificationBell
                iconOnly
                key={viewer.userId}
                to="/company/notifications"
              />
            ) : null
          }
          homeTo={
            isCompanyWorkspace && !isCompanyManager ? '/company/jobs' : '/'
          }
          showDiscoveryAction={
            !isCompanyWorkspace && viewer.role !== USER_ROLE.COMPANY_STAFF
          }
          isCandidate={isCandidate}
          isCompanyManager={isCompanyManager}
          isRecruiter={isRecruiter}
        />

        <FlashMessage />

        <main
          id={isCompanyManager ? 'company-main' : undefined}
          ref={mainRef}
          tabIndex={isCompanyManager ? -1 : undefined}
          className={cn(
            'flex min-w-0 flex-1',
            isCompanyManager && 'outline-none',
            isFullBleedWorkspace && 'min-h-0 overflow-hidden',
          )}
        >
          <Outlet />
        </main>

        {!isFullBleedWorkspace && (
          <AppFooter
            isCompanyManager={isCompanyManager}
            isRecruiter={isRecruiter}
            showDiscoveryLinks={viewer.role !== USER_ROLE.COMPANY_STAFF}
          />
        )}
      </div>
    </UnsavedChangesProvider>
  )
}

export default RootLayout
