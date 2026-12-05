import { Bell, RefreshCw } from 'lucide-react'
import { useState } from 'react'

import { getOwnNotificationApi } from '@/apis/notification.api'
import { listPrimaryRecoveryJobsApi } from '@/apis/recruiter-job.api'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  JOB_STATUS_LABEL,
  ReplacePrimaryDialog,
  useResource,
} from '@/features/recruiter-workspace/public'
import { NOTIFICATION_TYPE } from '@/utils/constant'

function PrimaryRecoveryModal({ notificationId, onClose }) {
  const notice = useResource(getOwnNotificationApi, notificationId)
  const recovery = useResource(listPrimaryRecoveryJobsApi)
  const [replacement, setReplacement] = useState(null)

  const notification = notice.data?.notification
  const validNotice = notification?.type === NOTIFICATION_TYPE.RECRUITER_PRIMARY_RECOVERY_REQUIRED
  const jobs = validNotice
    ? (recovery.data?.jobs ?? []).filter(
        (job) => job.primaryRecruiter.userId === String(notification.recruiterUserId),
      )
    : []

  return (
    <>
      {!replacement && (
        <AlertDialog open onOpenChange={(open) => !open && onClose()}>
          <AlertDialogContent data-area="company-manager" className="max-h-[90svh] max-w-2xl overflow-y-auto p-0">
            <AlertDialogHeader className="border-b px-5 py-4 sm:px-6">
              <AlertDialogTitle className="flex items-center gap-2 text-base">
                <Bell aria-hidden="true" className="size-4 text-primary" />
                Trách nhiệm tuyển dụng cần xử lý
              </AlertDialogTitle>
              <AlertDialogDescription>
                Kiểm tra các Job đang cần Primary hợp lệ trước khi tiếp tục tuyển dụng.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-5 px-5 pb-5 sm:px-6 sm:pb-6">
              {notice.loading || recovery.loading ? (
                <p className="py-8 text-center text-sm text-muted-foreground" role="status">
                  Đang tải trách nhiệm tuyển dụng…
                </p>
              ) : notice.error || recovery.error || !validNotice ? (
                <div className="space-y-3 py-5 text-sm">
                  <p role="alert" className="text-destructive">
                    {notice.error?.message || recovery.error?.message || 'Thông báo này không thuộc luồng thay Primary.'}
                  </p>
                  <Button onClick={() => { notice.reload(); recovery.reload() }} variant="outline">
                    <RefreshCw aria-hidden="true" className="size-4" />
                    Thử lại
                  </Button>
                </div>
              ) : (
                <>
                  <section data-cm-tone="warning" className="cm-context rounded-xl border p-4">
                    <h3 className="text-sm font-semibold">Primary Recruiter không còn đủ điều kiện</h3>
                    <p className="mt-2 text-sm leading-6">{notification.content}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Thông báo được ghi nhận lúc {new Date(notification.createdAt).toLocaleString('vi-VN')}.
                      Danh sách bên dưới phản ánh trạng thái hiện tại.
                    </p>
                  </section>
                  <section aria-labelledby="primary-recovery-heading" className="space-y-3">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <h3 id="primary-recovery-heading" className="text-sm font-semibold">
                          Job cần thay Primary
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Chọn người đang hỗ trợ Job và còn đủ điều kiện hoạt động.
                        </p>
                      </div>
                      <span data-cm-tone="warning" className="cm-accent-text text-2xl font-semibold tabular-nums">
                        {jobs.length}
                      </span>
                    </div>
                    {jobs.length === 0 ? (
                      <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
                        Không còn Job cần thay Primary cho Recruiter này.
                      </p>
                    ) : (
                      <ul className="divide-y rounded-lg border bg-card px-4">
                        {jobs.map((job) => (
                          <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold break-words">
                                {job.title || `Job nháp · ${job.id}`}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {JOB_STATUS_LABEL[job.status] || job.status} · Primary không còn đủ điều kiện
                              </p>
                            </div>
                            <Button
                              onClick={() => setReplacement({ jobId: job.id })}
                              size="sm"
                              variant="outline"
                            >
                              Thay Primary
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              )}
              <div className="flex justify-end border-t pt-4">
                <Button onClick={onClose} variant="outline">Đóng</Button>
              </div>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {replacement && (
        <ReplacePrimaryDialog
          jobId={replacement.jobId}
          recovery
          onClose={() => setReplacement(null)}
          onDone={() => { setReplacement(null); recovery.reload() }}
        />
      )}
    </>
  )
}

export default PrimaryRecoveryModal
