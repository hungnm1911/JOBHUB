import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { assignApplicationApi, reassignApplicationApi } from '@/apis/recruiter-application.api'
import { listAssignmentOptionsApi } from '@/apis/recruiter-job.api'
import { ErrorState, ListSkeleton, Pager } from '@/components/common/ListStates'

import { useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { toRecruiterErrorMessage } from '../utils'
import ConfirmDialog from './ConfirmDialog'
import { Avatar, SearchInput } from './Panel'

const loadOptions = ({ jobId, query }) => listAssignmentOptionsApi(jobId, query)

function AssignDialog({ jobId, application, membershipId, onClose, onDone }) {
  const current = application.assignedRecruiterCompanyMemberId
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebouncedValue(keyword.trim())
  const params = useMemo(
    () => ({ jobId, query: { page, limit: 10, ...(q ? { q } : {}) } }),
    [jobId, page, q],
  )
  const { data, loading, refreshing, error, reload } = useResource(
    loadOptions,
    params,
  )
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const options = (data?.recruiters ?? []).filter(
    (item) => item.companyMemberId !== current,
  )

  const confirm = async () => {
    setBusy(true)
    try {
      if (current) {
        await reassignApplicationApi(jobId, application.id, {
          assigneeCompanyMemberId: selected,
          expectedAssigneeCompanyMemberId: current,
          expectedVersion: application.version,
        })
      } else {
        await assignApplicationApi(jobId, application.id, {
          assigneeCompanyMemberId: selected,
          expectedVersion: application.version,
        })
      }
      toast.success(current ? 'Đã đổi người xử lý.' : 'Đã phân công hồ sơ.')
      onDone()
    } catch (assignError) {
      toast.error(toRecruiterErrorMessage(assignError))
      onDone()
    } finally {
      setBusy(false)
    }
  }

  let list
  if (loading) list = <ListSkeleton label="Đang tải đội tuyển dụng" rows={3} />
  else if (error)
    list = <ErrorState className="py-6" error={error} onRetry={reload} />
  else if (options.length === 0) {
    list = (
      <p className="text-sm text-muted-foreground">
        Không còn ai trong đội đủ điều kiện nhận hồ sơ.
      </p>
    )
  } else {
    list = (
      <ul className="max-h-72 space-y-1.5 overflow-y-auto py-0.5">
        {options.map((member) => (
          <li key={member.companyMemberId}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors hover:bg-secondary/50 has-checked:border-primary has-checked:bg-primary/5">
              <input
                checked={selected === member.companyMemberId}
                className="size-4 accent-primary"
                name="assignee"
                onChange={() => setSelected(member.companyMemberId)}
                type="radio"
              />
              <Avatar className="size-8" person={member} />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium break-words">
                  {member.fullName}
                  {member.companyMemberId === membershipId
                    ? ' (bạn nhận xử lý)'
                    : ''}
                </span>
                <span className="block text-xs break-words text-muted-foreground">
                  {member.jobTitle}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ConfirmDialog
      busy={busy}
      confirmDisabled={
        loading ||
        refreshing ||
        Boolean(error) ||
        !options.some((item) => item.companyMemberId === selected)
      }
      confirmLabel="Xác nhận"
      description="Trạng thái tuyển dụng của hồ sơ được giữ nguyên."
      onCancel={onClose}
      onConfirm={confirm}
      open
      title={current ? 'Đổi người xử lý' : 'Phân công hồ sơ'}
    >
      <SearchInput
        label="Tìm người nhận hồ sơ"
        onChange={(value) => {
          setKeyword(value)
          setPage(1)
          setSelected('')
        }}
        value={keyword}
      />
      {list}
      <Pager
        onPageChange={(value) => {
          setPage(value)
          setSelected('')
        }}
        pagination={data?.pagination}
        unit="người"
      />
    </ConfirmDialog>
  )
}

export default AssignDialog
