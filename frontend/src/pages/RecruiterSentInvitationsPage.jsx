import { MailCheck, UserSearch } from 'lucide-react'
import { Link } from 'react-router-dom'

import { BlurFade } from '@/components/ui/blur-fade'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import RecruiterPageHeader from '@/features/recruiter-workspace/components/RecruiterPageHeader'
import SentInvitationsList from '@/features/recruiter-workspace/components/SentInvitationsList'

function RecruiterSentInvitationsPage() {
  return (
    <div className="space-y-5">
      <BlurFade duration={0.3}>
        <RecruiterPageHeader
          actions={
            <ShimmerButton as={Link} className="h-10 px-4" to="/recruiter/candidates">
              <UserSearch aria-hidden="true" className="size-4" />
              Săn ứng viên mới
            </ShimmerButton>
          }
          breadcrumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Lời mời đã gửi' }]}
          description="Theo dõi tất cả lời mời ứng tuyển do chính bạn đã gửi ở cả vai trò Phụ trách chính và Hỗ trợ"
          leading={
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-indigo-200/80 bg-indigo-50 text-indigo-700 shadow-2xs">
              <MailCheck aria-hidden="true" className="size-6" />
            </span>
          }
          title="Lời mời đã gửi của tôi"
        />
      </BlurFade>
      <SentInvitationsList />
    </div>
  )
}

export default RecruiterSentInvitationsPage
