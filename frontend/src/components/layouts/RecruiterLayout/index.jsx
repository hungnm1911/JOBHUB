import { useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'

import AppFooter from '@/components/common/AppFooter'
import AppHeader from '@/components/common/AppHeader'
import FlashMessage from '@/components/common/FlashMessage'
import UnsavedChangesProvider from '@/components/common/UnsavedChangesProvider'
import HeaderAccountMenu from '@/features/authentication/components/HeaderAccountMenu'
import RecruiterHeaderActions from '@/features/recruiter-workspace/components/RecruiterHeaderActions'
import useUnreadNotificationCount from '@/features/recruiter-workspace/hooks/useUnreadNotificationCount'
import { cn } from '@/lib/utils'

import useRecruiterDocumentTitle from './hooks/useRecruiterDocumentTitle'

// Recruiter pages use the website header with all recruiter menus, like Candidate pages.
function RecruiterLayout() {
  const location = useLocation()
  const mainRef = useRef(null)
  useRecruiterDocumentTitle()
  const { count: unreadCount, refresh: refreshUnreadCount } = useUnreadNotificationCount()
  const isFullBleedWorkspace = location.pathname.startsWith('/recruiter/messages')

  // The recruiter route group sits outside RootLayout, so it mounts its own provider.
  return (
    <UnsavedChangesProvider>
      <div
        className={cn(
          'flex flex-col bg-background',
          isFullBleedWorkspace ? 'h-svh overflow-hidden' : 'min-h-svh',
        )}
        data-area="recruiter"
      >
        <ScrollRestoration />
        <a
          className="sr-only rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60]"
          href="#recruiter-main"
          onClick={(event) => {
            event.preventDefault()
            mainRef.current?.focus()
          }}
        >
          Bỏ qua tới nội dung
        </a>
        <AppHeader
          accountArea={<HeaderAccountMenu />}
          headerActions={<RecruiterHeaderActions onRead={refreshUnreadCount} unreadCount={unreadCount} />}
          isRecruiter
        />
        <FlashMessage />
        <main
          className={cn(
            'flex min-w-0 flex-1 outline-none',
            isFullBleedWorkspace
              ? 'min-h-0 w-full overflow-hidden'
              : 'mx-auto w-full max-w-6xl flex-col px-4 py-6 sm:px-6 sm:py-8',
          )}
          id="recruiter-main"
          ref={mainRef}
          tabIndex={-1}
        >
          <Outlet context={{ refreshUnreadCount }} />
        </main>
        {!isFullBleedWorkspace && <AppFooter isRecruiter showDiscoveryLinks={false} />}
      </div>
    </UnsavedChangesProvider>
  )
}

export default RecruiterLayout
