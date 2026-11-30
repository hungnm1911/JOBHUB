import { KeyRound, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { BlurFade } from '@/components/ui/blur-fade'
import { BorderBeam } from '@/components/ui/border-beam'
import { MagicCard } from '@/components/ui/magic-card'
import ChangePasswordForm from '@/features/authentication/components/ChangePasswordForm'
import RecruiterPageHeader from '@/features/recruiter-workspace/components/RecruiterPageHeader'
import { FLASH_MESSAGE_TYPE } from '@/utils/constant'

function RecruiterChangePasswordPage() {
  const navigate = useNavigate()

  return (
    <div className="mx-auto w-full max-w-xl space-y-5">
      <BlurFade duration={0.3}>
        <RecruiterPageHeader
          breadcrumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Đổi mật khẩu' }]}
          description="Cập nhật mật khẩu tài khoản nhà tuyển dụng của bạn để bảo vệ thông tin tuyển dụng nội bộ."
          leading={
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary shadow-2xs">
              <KeyRound aria-hidden="true" className="size-6" />
            </span>
          }
          title="Đổi mật khẩu"
        />
      </BlurFade>

      <MagicCard className="p-5 shadow-2xs sm:p-6">
        <BorderBeam duration={9} size={72} />
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            Vì lý do bảo mật, ngay sau khi đổi mật khẩu thành công, toàn bộ phiên đăng nhập hiện
            tại sẽ tự động thu hồi và bạn sẽ đăng nhập lại bằng mật khẩu mới.
          </span>
        </div>

        <ChangePasswordForm
          onChanged={() =>
            navigate('/login', {
              replace: true,
              state: {
                flash: {
                  type: FLASH_MESSAGE_TYPE.SUCCESS,
                  title: 'Đổi mật khẩu thành công',
                  message: 'Hãy đăng nhập lại bằng mật khẩu mới.',
                },
              },
            })
          }
        />
      </MagicCard>
    </div>
  )
}

export default RecruiterChangePasswordPage
