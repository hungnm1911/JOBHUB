import { BriefcaseBusiness, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'

import { BlurFade } from '@/components/ui/blur-fade'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import ManagedJobList from '@/features/recruiter-workspace/components/ManagedJobList'
import RecruiterPageHeader from '@/features/recruiter-workspace/components/RecruiterPageHeader'

function RecruiterJobsPage() {
  return (
    <div className="space-y-5">
      <BlurFade duration={0.3}>
        <RecruiterPageHeader
          actions={
            <ShimmerButton as={Link} className="h-10 px-4" to="/recruiter/jobs/new">
              <Plus aria-hidden="true" className="size-4" />
              Tạo job mới
            </ShimmerButton>
          }
          breadcrumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Job phụ trách chính' }]}
          description="Các Job bạn là người phụ trách chính — quản lý nội dung, gửi duyệt, đội tuyển dụng và phân công hồ sơ"
          leading={
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-200/80 bg-emerald-50 text-emerald-700 shadow-2xs">
              <BriefcaseBusiness aria-hidden="true" className="size-6" />
            </span>
          }
          title="Job phụ trách chính"
        />
      </BlurFade>
      <ManagedJobList />
    </div>
  )
}

export default RecruiterJobsPage
