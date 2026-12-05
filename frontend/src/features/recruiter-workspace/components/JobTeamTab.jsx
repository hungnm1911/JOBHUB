import { UserPlus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import {
  getJobTeamApi,
  listAssignmentOptionsApi,
  listPrimaryRecoveryOptionsApi,
  removeSupportingRecruiterApi,
  replaceJobPrimaryApi,
} from '@/apis/recruiter-job.api'
import { ErrorState, ListSkeleton, Pager } from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'
import { JOB_STATUS } from '@/utils/constant'

import useResource from '../hooks/useResource'
import { getEffectiveJobStatus, toRecruiterErrorMessage } from '../utils'
import AddSupportingDialog from './AddSupportingDialog'
import ConfirmDialog from './ConfirmDialog'
import Panel, { Avatar } from './Panel'

const loadPrimaryOptions = ({ jobId, query, recovery }) =>
  recovery
    ? listPrimaryRecoveryOptionsApi(jobId, query)
    : listAssignmentOptionsApi(jobId, query)

function ReplacePrimaryDialog({ jobId, supporting = [], onClose, onDone, recovery = false }) {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState('')
  const [keep, setKeep] = useState(!recovery)
  const [busy, setBusy] = useState(false)
  const params = useMemo(
    () => ({ jobId, query: { page, limit: 20 }, recovery }),
    [jobId, page, recovery],
  )
  const { data, loading, refreshing, error, reload } = useResource(
    loadPrimaryOptions,
    params,
  )
  const members = recovery
    ? (data?.recruiters ?? [])
    : (data?.recruiters ?? []).filter((member) =>
        supporting.some((item) => item.companyMemberId === member.companyMemberId),
      )
  const confirm = async () => {
    setBusy(true)
    try {
      await replaceJobPrimaryApi(jobId, {
        newPrimaryCompanyMemberId: selected,
        keepOldPrimaryAsSupporting: keep,
      })
      toast.success('Đã thay Primary Recruiter.')
    } catch (failure) {
      toast.error(toRecruiterErrorMessage(failure))
    } finally {
      setBusy(false)
      onDone()
    }
  }
  return (
    <ConfirmDialog
      busy={busy}
      confirmDisabled={
        loading ||
        refreshing ||
        Boolean(error) ||
        !members.some((member) => member.companyMemberId === selected)
      }
      confirmLabel="Thay Primary"
      description={recovery
        ? 'Primary cũ đã mất điều kiện hoạt động và sẽ rời đội. Chọn Supporting hợp lệ của Job để thay thế.'
        : 'Primary mới phải là Supporting hợp lệ của chính Job này.'}
      onCancel={onClose}
      onConfirm={confirm}
      open
      title="Thay Primary Recruiter"
    >
      {loading ? (
        <ListSkeleton rows={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <>
          {members.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Chưa có Supporting hợp lệ trong trang này. Thêm Supporting trước
              nếu đội chưa có người hỗ trợ.
            </p>
          )}
          <div className="space-y-2">
            {members.map((member) => (
              <label
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-secondary/50 has-checked:border-primary has-checked:bg-primary/5"
                key={member.companyMemberId}
              >
                <input
                  checked={selected === member.companyMemberId}
                  className="size-4 accent-primary"
                  name="new-primary"
                  onChange={() => setSelected(member.companyMemberId)}
                  type="radio"
                />
                <Avatar className="size-7" person={member} />
                <span className="min-w-0 flex-1 font-medium break-words">{member.fullName}</span>
              </label>
            ))}
          </div>
          <Pager
            onPageChange={(value) => {
              setPage(value)
              setSelected('')
            }}
            pagination={data?.pagination}
            unit="thành viên"
          />
        </>
      )}
      {!recovery && <label className="flex items-start gap-2 text-sm">
        <input
          checked={keep}
          className="mt-1"
          onChange={(e) => setKeep(e.target.checked)}
          type="checkbox"
        />
        Giữ Primary cũ làm Supporting
      </label>}
      <p className="text-sm text-muted-foreground">
        Nếu Primary cũ rời đội, hồ sơ chưa kết thúc đang giao cho họ sẽ về Chưa
        phân công. Không tự giao hồ sơ sang Primary mới.
      </p>
    </ConfirmDialog>
  )
}

function MemberRow({ member, role, action }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <Avatar person={member} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold break-words">
          {member?.fullName ?? 'Không còn thông tin'}
        </p>
        <p className="text-xs text-muted-foreground">
          {[role, member?.jobTitle].filter(Boolean).join(' · ')}
        </p>
      </div>
      {action}
    </li>
  )
}

function JobTeamTab({ job, isPrimary, isManager = false, onChanged }) {
  const { data, loading, refreshing, error, reload } = useResource(
    getJobTeamApi,
    job.id,
  )
  const [adding, setAdding] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const canManage =
    !refreshing &&
    (isPrimary || isManager) &&
    getEffectiveJobStatus(job) === JOB_STATUS.PUBLISHED

  if (loading) return <ListSkeleton label="Đang tải đội tuyển dụng" rows={3} />
  if (error) {
    return (
      <ErrorState
        error={error}
        forbiddenDescription="Không xem được đội tuyển dụng của tin đã kết thúc, hoặc bạn không còn trong đội."
        onRetry={reload}
      />
    )
  }

  const team = data.team
  const supporting = team.supportingRecruiters ?? []

  const remove = async () => {
    setBusy(true)
    try {
      await removeSupportingRecruiterApi(job.id, removing.companyMemberId)
      toast.success('Đã gỡ khỏi đội tuyển dụng.')
      reload()
    } catch (removeError) {
      toast.error(
        removeError.status === 409
          ? 'Không gỡ được: người này còn trách nhiệm chưa chuyển giao hoặc đội đã thay đổi.'
          : toRecruiterErrorMessage(removeError),
      )
      reload()
    } finally {
      setBusy(false)
      setRemoving(null)
    }
  }

  return (
    <div className="space-y-4">
      <Panel
        actions={
          isManager &&
          canManage && (
            <Button
              onClick={() => setReplacing(true)}
              size="sm"
              variant="outline"
            >
              Thay Primary
            </Button>
          )
        }
        title="Phụ trách chính"
      >
        <ul>
          <MemberRow member={team.primaryRecruiter} role="Phụ trách chính" />
        </ul>
      </Panel>
      <Panel
        actions={
          canManage && (
            <Button onClick={() => setAdding(true)} size="sm" type="button">
              <UserPlus aria-hidden="true" className="size-4" />
              Thêm người hỗ trợ
            </Button>
          )
        }
        title={`Người hỗ trợ (${supporting.length})`}
      >
        {supporting.length === 0 ? (
          <p className="text-sm text-muted-foreground">Chưa có người hỗ trợ.</p>
        ) : (
          <ul className="divide-y">
            {supporting.map((member) => (
              <MemberRow
                action={
                  canManage && (
                    <Button
                      aria-label={`Gỡ ${member.fullName} khỏi đội`}
                      className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setRemoving(member)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Gỡ
                    </Button>
                  )
                }
                key={member.companyMemberId}
                member={member}
                role="Hỗ trợ"
              />
            ))}
          </ul>
        )}
        {!canManage && (
          <p className="mt-3 text-xs text-muted-foreground">
            {isManager
              ? 'Đội chỉ được thay đổi khi Job còn hiệu lực tuyển dụng.'
              : 'Chỉ người phụ trách chính thay đổi được đội, và chỉ khi tin đang tuyển.'}
          </p>
        )}
      </Panel>

      {adding && (
        <AddSupportingDialog
          jobId={job.id}
          onAdded={() => {
            setAdding(false)
            reload()
          }}
          onClose={() => setAdding(false)}
        />
      )}
      {replacing && (
        <ReplacePrimaryDialog
          jobId={job.id}
          supporting={supporting}
          onClose={() => setReplacing(false)}
          onDone={() => {
            setReplacing(false)
            reload()
            onChanged?.()
          }}
        />
      )}
      <ConfirmDialog
        busy={busy}
        confirmLabel="Gỡ khỏi đội"
        description={`${
          removing?.fullName ?? ''
        } sẽ rời đội. Hồ sơ chưa kết thúc đang giao cho họ sẽ về Chưa phân công; dữ liệu lịch sử được giữ lại.`}
        destructive
        onCancel={() => setRemoving(null)}
        onConfirm={remove}
        open={Boolean(removing)}
        title="Gỡ người hỗ trợ?"
      />
    </div>
  )
}

export default JobTeamTab
export { ReplacePrimaryDialog }
