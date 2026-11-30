import { ClipboardCheck, MessageSquare } from 'lucide-react'
import { Link } from 'react-router-dom'

import { BlurFade } from '@/components/ui/blur-fade'
import { Button } from '@/components/ui/button'
import MyApplicationList from '@/features/recruiter-workspace/components/MyApplicationList'
import RecruiterPageHeader from '@/features/recruiter-workspace/components/RecruiterPageHeader'

function RecruiterMyApplicationsPage() {
  return (
    <div className="space-y-5">
      <BlurFade duration={0.3}>
        <RecruiterPageHeader
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/recruiter/messages">
                <MessageSquare aria-hidden="true" className="size-4" />
                Hộp thư tin nhắn
              </Link>
            </Button>
          }
          breadcrumbs={[
            { label: 'Trang chủ', to: '/' },
            { label: 'Hồ sơ của tôi' },
          ]}
          description="Theo dõi tiến trình tuyển dụng, lịch phỏng vấn và trao đổi với các ứng viên được giao cho bạn"
          leading={
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary shadow-2xs">
              <ClipboardCheck aria-hidden="true" className="size-6" />
            </span>
          }
          title="Hồ sơ được giao cho tôi"
        />
      </BlurFade>
      <MyApplicationList />
    </div>
  )
}

export default RecruiterMyApplicationsPage
