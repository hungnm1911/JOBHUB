import { BriefcaseBusiness, MailCheck, UsersRound } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { BlurFade } from '@/components/ui/blur-fade'
import ParticipatingJobList from '@/features/recruiter-workspace/components/ParticipatingJobList'
import RecruiterPageHeader from '@/features/recruiter-workspace/components/RecruiterPageHeader'
import ScrollFade from '@/features/recruiter-workspace/components/ScrollFade'
import SentInvitationsList from '@/features/recruiter-workspace/components/SentInvitationsList'
import { cn } from '@/lib/utils'

const PARTICIPATING_TABS = Object.freeze([
  { key: 'jobs', label: 'Danh sách Job tham gia', icon: BriefcaseBusiness },
  { key: 'invitations', label: 'Lời mời đã gửi của tôi', icon: MailCheck },
])

function RecruiterParticipatingJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'invitations' ? 'invitations' : 'jobs'

  const selectTab = (key) => {
    setSearchParams(key === 'invitations' ? { tab: 'invitations' } : {})
  }

  return (
    <div className="space-y-5">
      <BlurFade duration={0.3}>
        <RecruiterPageHeader
          breadcrumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Job tôi tham gia' }]}
          description="Tất cả Job bạn có mặt trong đội tuyển dụng — vai trò Phụ trách chính xem mọi hồ sơ; vai trò Hỗ trợ xem hồ sơ được giao và toàn bộ lời mời do chính bạn đã gửi"
          leading={
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-sky-200/80 bg-sky-50 text-sky-700 shadow-2xs">
              <UsersRound aria-hidden="true" className="size-6" />
            </span>
          }
          title="Job tôi tham gia"
        >
          <ScrollFade>
            <div aria-label="Mục Job tham gia" className="flex min-w-max gap-1" role="tablist">
              {PARTICIPATING_TABS.map((tab) => {
                const Icon = tab.icon
                const isSelected = tab.key === activeTab
                return (
                  <button
                    aria-controls="participating-tabpanel"
                    aria-selected={isSelected}
                    className={cn(
                      'inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:rounded-t-md focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? 'rounded-t-md border-primary bg-primary/10 font-semibold text-primary'
                        : 'border-transparent text-muted-foreground hover:rounded-t-md hover:bg-card/70 hover:text-foreground',
                    )}
                    id={`participating-tab-${tab.key}`}
                    key={tab.key}
                    onClick={() => selectTab(tab.key)}
                    role="tab"
                    tabIndex={isSelected ? 0 : -1}
                    type="button"
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </ScrollFade>
        </RecruiterPageHeader>
      </BlurFade>

      <div
        aria-labelledby={`participating-tab-${activeTab}`}
        id="participating-tabpanel"
        role="tabpanel"
        tabIndex={0}
      >
        {activeTab === 'invitations' ? <SentInvitationsList /> : <ParticipatingJobList />}
      </div>
    </div>
  )
}

export default RecruiterParticipatingJobsPage
