import { UsersRound } from 'lucide-react'

import { BlurFade } from '@/components/ui/blur-fade'
import ParticipatingJobList from '@/features/recruiter-workspace/components/ParticipatingJobList'
import RecruiterPageHeader from '@/features/recruiter-workspace/components/RecruiterPageHeader'

function RecruiterParticipatingJobsPage() {
  return (
    <div className="space-y-5">
      <BlurFade duration={0.3}>
        <RecruiterPageHeader
          breadcrumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Job tôi tham gia' }]}
          description="Tất cả Job bạn có mặt trong đội tuyển dụng — vai trò Phụ trách chính xem mọi hồ sơ; vai trò Hỗ trợ xem hồ sơ được giao cho bạn"
          leading={
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-sky-200/80 bg-sky-50 text-sky-700 shadow-2xs">
              <UsersRound aria-hidden="true" className="size-6" />
            </span>
          }
          title="Job tôi tham gia"
        />
      </BlurFade>
      <ParticipatingJobList />
    </div>
  )
}

export default RecruiterParticipatingJobsPage
