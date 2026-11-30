import { useRef, useState } from 'react'
import { UserX } from 'lucide-react'
import { terminateAdminAccountApi } from '@/apis/platform-admin.api'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/features/recruiter-workspace/public'
import useSessionViewer from '@/features/authentication/hooks/useSessionViewer'
import { USER_ROLE, USER_STATUS, COMPANY_MEMBER_ROLE } from '@/utils/constant'

function AdminTerminateAccount({
  account,
  onComplete,
  disabled = false,
  iconOnly = false,
}) {
  const viewer = useSessionViewer()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const recruiter =
    account?.role === USER_ROLE.COMPANY_STAFF &&
    account.membership?.role === COMPANY_MEMBER_ROLE.RECRUITER
  const eligible =
    account &&
    account.id !== viewer.userId &&
    (account.role === USER_ROLE.CANDIDATE || recruiter) &&
    [USER_STATUS.ACTIVE, USER_STATUS.LOCKED].includes(account.status)
  const terminate = async () => {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      await terminateAdminAccountApi(account.id)
      setOpen(false)
      onComplete()
    } catch (failure) {
      // User termination can commit before Recruiter responsibility cleanup fails.
      // Reread instead of assuming the account is still ACTIVE; retries are safe.
      setError(
        `${failure.message} Trạng thái tài khoản sẽ được tải lại để kiểm tra kết quả.`,
      )
      setOpen(false)
      onComplete()
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }
  return (
    <>
      {error && (
        <p className="max-w-sm text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      {eligible && (
        <Button
          aria-label={`Chấm dứt tài khoản ${account.fullName} (${account.email})`}
          title="Chấm dứt tài khoản"
          className={
            iconOnly
              ? 'rounded-lg border-destructive/20 bg-destructive/5 text-destructive shadow-none hover:bg-destructive/10 hover:text-destructive'
              : undefined
          }
          variant={iconOnly ? 'outline' : 'destructive'}
          size={iconOnly ? 'icon' : 'default'}
          disabled={disabled || busy}
          onClick={() => {
            setError('')
            setOpen(true)
          }}
        >
          <UserX aria-hidden="true" className="size-[18px]" />
          {!iconOnly && 'Chấm dứt tài khoản'}
        </Button>
      )}
      <ConfirmDialog
        open={open}
        title="Chấm dứt tài khoản này?"
        description="Tài khoản sẽ không thể đăng nhập hoặc tiếp tục sử dụng hệ thống. Các phiên đăng nhập hiện tại sẽ bị thu hồi. Dữ liệu và lịch sử được giữ lại. Không thể khôi phục tài khoản qua chức năng hiện tại."
        confirmLabel="Chấm dứt tài khoản"
        destructive
        busy={busy}
        onCancel={() => setOpen(false)}
        onConfirm={terminate}
      >
        <div className="min-w-0 rounded-lg bg-secondary p-4 text-sm [overflow-wrap:anywhere]">
          <p className="font-semibold">{account?.fullName}</p>
          <p className="mt-1 text-muted-foreground">{account?.email}</p>
        </div>
        {recruiter && (
          <p className="text-sm text-muted-foreground">
            Các hồ sơ ứng tuyển chưa kết thúc đang được giao cho người này sẽ
            được bỏ phân công để doanh nghiệp phân công lại.
          </p>
        )}
      </ConfirmDialog>
    </>
  )
}
export default AdminTerminateAccount
