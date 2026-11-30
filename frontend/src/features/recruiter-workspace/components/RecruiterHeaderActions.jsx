import { MessageSquare } from 'lucide-react'
import { NavLink } from 'react-router-dom'

import { cn } from '@/lib/utils'

import useUnreadNotificationCount from '../hooks/useUnreadNotificationCount'
import NotificationMenu from './NotificationMenu'

// Messages and notifications sit as icons beside the account menu, as for Candidates.
function RecruiterHeaderActions({ unreadCount, onRead }) {
  return (
    <div className="flex shrink-0 items-center gap-1 border-l pl-2 sm:pl-3">
      <NavLink
        aria-label="Tin nhắn"
        className={({ isActive }) =>
          cn(
            'inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
            isActive && 'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary',
          )
        }
        title="Tin nhắn"
        to="/recruiter/messages"
      >
        <MessageSquare aria-hidden="true" className="size-[18px]" />
      </NavLink>
      <NotificationMenu onRead={onRead} unreadCount={unreadCount} />
    </div>
  )
}

// For pages outside the recruiter layout (the website home), which keeps its own count.
function ConnectedRecruiterHeaderActions() {
  const { count, refresh } = useUnreadNotificationCount()
  return <RecruiterHeaderActions onRead={refresh} unreadCount={count} />
}

export { ConnectedRecruiterHeaderActions }
export default RecruiterHeaderActions
