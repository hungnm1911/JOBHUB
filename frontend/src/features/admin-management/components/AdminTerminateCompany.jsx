import { useRef, useState } from 'react'
import { Ban } from 'lucide-react'
import { toast } from 'sonner'
import { terminateAdminCompanyApi } from '@/apis/platform-admin.api'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/features/recruiter-workspace/public'
import {
  COMPANY_APPROVAL_STATUS,
  COMPANY_OPERATIONAL_STATUS,
  USER_STATUS,
} from '@/utils/constant'

function AdminTerminateCompany({
  company,
  manager,
  disabled = false,
  iconOnly = false,
  onComplete,
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)
  const eligible =
    company?.approvalStatus === COMPANY_APPROVAL_STATUS.APPROVED &&
    company?.operationalStatus === COMPANY_OPERATIONAL_STATUS.ACTIVE &&
    manager?.status === USER_STATUS.ACTIVE
  const terminate = async () => {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    try {
      await terminateAdminCompanyApi(company.id)
      toast.success(
        'Đã chấm dứt hoạt động doanh nghiệp và quyền truy cập của Manager.',
      )
      setOpen(false)
      onComplete()
    } catch (error) {
      toast.error(error.message)
      setOpen(false)
      onComplete()
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }
  return (
    <>
      {eligible && (
        <Button
          aria-label={`Chấm dứt hoạt động doanh nghiệp ${company.name}`}
          title="Chấm dứt hoạt động doanh nghiệp"
          variant={iconOnly ? 'outline' : 'destructive'}
          size={iconOnly ? 'icon' : 'default'}
          className={
            iconOnly
              ? 'rounded-lg border-destructive/20 bg-destructive/5 text-destructive shadow-none hover:bg-destructive/10 hover:text-destructive'
              : undefined
          }
          disabled={disabled || busy}
          onClick={() => {
            setOpen(true)
          }}
        >
          <Ban aria-hidden="true" className="size-[18px]" />
          {!iconOnly && 'Chấm dứt hoạt động doanh nghiệp'}
        </Button>
      )}
      <ConfirmDialog
        open={open}
        title="Chấm dứt hoạt động doanh nghiệp?"
        description="Manager sẽ mất quyền truy cập và các Recruiter không thể tiếp tục nghiệp vụ của doanh nghiệp. Dữ liệu, hồ sơ ứng tuyển và lịch sử được giữ lại. Không thể khôi phục qua chức năng hiện tại."
        confirmLabel="Chấm dứt hoạt động doanh nghiệp"
        destructive
        busy={busy}
        onCancel={() => setOpen(false)}
        onConfirm={terminate}
      >
        <div className="rounded-lg bg-secondary p-4 text-sm [overflow-wrap:anywhere]">
          <p className="font-semibold">{company?.name}</p>
          <p className="mt-1 text-muted-foreground">
            {manager?.fullName} · {manager?.email}
          </p>
        </div>
      </ConfirmDialog>
    </>
  )
}
export default AdminTerminateCompany
