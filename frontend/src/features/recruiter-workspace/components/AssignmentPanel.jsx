import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import {
  unassignApplicationApi,
} from '@/apis/recruiter-application.api'
import { Button } from '@/components/ui/button'
import { JOB_STATUS } from '@/utils/constant'

import {
  TERMINAL_STATUSES,
  getEffectiveJobStatus,
  toRecruiterErrorMessage,
} from '../utils'
import AssignDialog from './AssignDialog'
import ConfirmDialog from './ConfirmDialog'
import Panel, { Avatar } from './Panel'

const ASSIGNABLE_JOB_STATUSES = [
  JOB_STATUS.PUBLISHED,
  JOB_STATUS.CLOSED,
  JOB_STATUS.EXPIRED,
]

function AssignmentPanel({
  job,
  application,
  membershipId,
  onChanged,
  allowProcessing = true,
  disabled = false,
}) {
  const [mode, setMode] = useState(null)
  const [busy, setBusy] = useState(false)
  const assignee = application.assignedRecruiter
  const assigneeId = application.assignedRecruiterCompanyMemberId
  const canManage =
    !disabled &&
    !TERMINAL_STATUSES.includes(application.status) &&
    ASSIGNABLE_JOB_STATUSES.includes(getEffectiveJobStatus(job))

  const unassign = async () => {
    setBusy(true)
    try {
      await unassignApplicationApi(job.id, application.id, {
        expectedAssigneeCompanyMemberId: assigneeId,
        expectedVersion: application.version,
      })
      toast.success('Đã bỏ phân công.')
    } catch (error) {
      toast.error(toRecruiterErrorMessage(error))
    } finally {
      onChanged()
      setBusy(false)
      setMode(null)
    }
  }

  return (
    <Panel title="Phân công">
      <div className="flex items-center gap-3">
        {assigneeId && <Avatar person={assignee} />}
        <p className="text-sm font-medium">
          {assigneeId
            ? assignee?.fullName ?? 'Không còn thông tin'
            : 'Chưa phân công'}
          {assigneeId === membershipId ? ' (bạn)' : ''}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {canManage && (
          <Button onClick={() => setMode('assign')} size="sm" type="button">
            {assigneeId ? 'Đổi người xử lý' : 'Phân công'}
          </Button>
        )}
        {canManage && assigneeId && (
          <Button
            onClick={() => setMode('unassign')}
            size="sm"
            type="button"
            variant="outline"
          >
            Bỏ phân công
          </Button>
        )}
        {allowProcessing && assigneeId && assigneeId === membershipId && (
          <Button asChild size="sm" variant="outline">
            <Link to={`/recruiter/my-applications/${application.id}`}>
              Xử lý hồ sơ
            </Link>
          </Button>
        )}
      </div>
      {mode === 'assign' && (
        <AssignDialog
          application={application}
          jobId={job.id}
          membershipId={membershipId}
          onClose={() => setMode(null)}
          onDone={() => {
            setMode(null)
            onChanged()
          }}
        />
      )}
      <ConfirmDialog
        busy={busy}
        confirmLabel="Bỏ phân công"
        description="Hồ sơ trở về trạng thái chưa phân công và tạm dừng xử lý, trò chuyện."
        destructive
        onCancel={() => setMode(null)}
        onConfirm={unassign}
        open={mode === 'unassign'}
        title="Bỏ phân công hồ sơ?"
      />
    </Panel>
  )
}

export default AssignmentPanel
