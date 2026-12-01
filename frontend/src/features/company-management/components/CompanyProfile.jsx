import { getOwnedCompanyApi } from '@/apis/company.api'
import { ErrorState, ListSkeleton } from '@/components/common/ListStates'
import { CompanyProfileForm } from '@/features/company-onboarding/public'
import { useResource } from '@/features/recruiter-workspace/public'

import CompanyPageHeader from './CompanyPageHeader'

function CompanyProfile() {
  const { data, loading, error, reload } = useResource(getOwnedCompanyApi)
  if (loading) return <ListSkeleton label="Đang tải hồ sơ công ty" />
  if (error) return <ErrorState error={error} onRetry={reload} />
  return (
    <div className="space-y-6">
      <CompanyPageHeader
        description="Giữ thông tin liên hệ, giới thiệu và hình ảnh doanh nghiệp luôn cập nhật."
        eyebrow={data.company.name}
        title="Hồ sơ công ty"
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <CompanyProfileForm
          active
          company={data.company}
          onSaved={reload}
          onStateChanged={reload}
        />
        <aside className="cm-context space-y-4 rounded-xl border p-5 text-sm leading-6">
          <h2 className="font-semibold">Hồ sơ doanh nghiệp</h2>
          <p className="text-muted-foreground">
            Giới thiệu rõ lĩnh vực hoạt động và môi trường làm việc để ứng viên
            hiểu hơn về công ty.
          </p>
          <div className="border-t pt-4">
            <h3 className="font-medium">Thông tin pháp lý</h3>
            <p className="mt-2 text-muted-foreground">
              Tên công ty và mã số doanh nghiệp đã được xác minh, không thay đổi
              tại đây.
            </p>
          </div>
          <p className="border-t pt-4 text-muted-foreground">
            Nhớ lưu sau khi cập nhật nội dung hoặc tải ảnh. Thay đổi thông tin
            tại đây không đưa công ty về xét duyệt lại.
          </p>
        </aside>
      </div>
    </div>
  )
}

export default CompanyProfile
