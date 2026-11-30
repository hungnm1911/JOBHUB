import { useNavigate } from 'react-router-dom'

import CompanyPageHeader from '@/features/company-management/components/CompanyPageHeader'
import RecruiterForm from '@/features/company-management/components/RecruiterForm'
import { FLASH_MESSAGE_TYPE } from '@/utils/constant'

export default function CompanyRecruiterCreatePage() {
  const navigate = useNavigate()
  return (
    <div className="space-y-5">
      <CompanyPageHeader
        tone="team"
        backTo="/company/recruiters"
        backLabel="Đội tuyển dụng"
        description="Gửi email để nhân viên tự thiết lập mật khẩu."
        title="Tạo Recruiter"
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <RecruiterForm
          onSaved={(recruiter) =>
            navigate(`/company/recruiters/${recruiter.id}`, {
              state: {
                flash: {
                  type: FLASH_MESSAGE_TYPE.SUCCESS,
                  title: 'Đã tạo Recruiter',
                  message:
                    'Email kích hoạt đã được gửi trực tiếp tới Recruiter.',
                },
              },
            })
          }
        />
        <aside
          data-cm-tone="team"
          className="cm-context space-y-4 rounded-xl border p-5 text-sm leading-6"
        >
          <h2 className="font-semibold">Bắt đầu cùng đội ngũ</h2>
          <ol className="list-decimal space-y-3 pl-4 text-muted-foreground">
            <li>Nhập thông tin và email công việc của nhân viên.</li>
            <li>Recruiter nhận email kích hoạt và tự thiết lập mật khẩu.</li>
            <li>
              Thêm nhân viên vào đội tuyển dụng của từng Job khi tài khoản đã
              sẵn sàng.
            </li>
          </ol>
          <p className="border-t pt-4 text-muted-foreground">
            Email là định danh đăng nhập. Mã nhân viên cần duy nhất trong công
            ty, kể cả nhân viên đã chấm dứt.
          </p>
        </aside>
      </div>
    </div>
  )
}
