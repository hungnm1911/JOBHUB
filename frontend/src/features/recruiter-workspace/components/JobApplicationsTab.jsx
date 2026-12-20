import { Inbox } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { listJobApplicationsApi, unassignApplicationApi } from '@/apis/recruiter-application.api'
import { getJobTeamApi } from '@/apis/recruiter-job.api'
import { ErrorState, ListSkeleton, Pager, StateMessage } from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { SelectDropdown } from '@/components/ui/select-dropdown'
import { APPLICATION_STATUS_LABEL } from '@/features/candidate-dashboard/utils'
import { APPLICATION_SOURCE, JOB_STATUS } from '@/utils/constant'

import useListSearch, { toListQuery, useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import {
  PIPELINE_STATUSES,
  SOURCE_OPTIONS,
  TERMINAL_STATUSES,
  formatDay,
  getEffectiveJobStatus,
  toRecruiterErrorMessage,
} from '../utils'
import AssignDialog from './AssignDialog'
import ConfirmDialog from './ConfirmDialog'
import { AssigneeChip, SourceChip } from './ApplicationChips'
import DataTable from './DataTable'
import { Avatar, FilterBar, ListCard, SearchInput } from './Panel'
import ApplicationStatusLabel from './ApplicationStatusLabel'

const UNASSIGNED = 'NONE'
const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Nộp mới nhất' },
  { value: 'createdAt', label: 'Nộp cũ nhất' },
  { value: '-updatedAt', label: 'Mới cập nhật' },
  { value: 'updatedAt', label: 'Cập nhật cũ nhất' },
]
const SEARCH_SPEC = Object.freeze({
  q: 'text',
  status: ['', ...PIPELINE_STATUSES],
  source: ['', ...Object.values(APPLICATION_SOURCE)],
  assigneeCompanyMemberId: 'text',
  sort: SORT_OPTIONS.map((option) => option.value),
})

const loadApplications = ({ jobId, query }) => listJobApplicationsApi(jobId, query)
const loadTeamOrNull = (jobId) => getJobTeamApi(jobId).catch(() => null)

const toApplicationPath = (application) =>
  `/recruiter/jobs/${application.jobId}/applications/${application.id}`

const ASSIGNABLE_JOB_STATUSES = [JOB_STATUS.PUBLISHED, JOB_STATUS.CLOSED, JOB_STATUS.EXPIRED]

const getColumns = (canManage, onAction) => [
  {
    header: 'Ứng viên',
    cell: (application) => (
      <Link
        className="flex min-w-48 items-center gap-3 rounded-sm font-semibold outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
        to={toApplicationPath(application)}
      >
        <Avatar person={application.candidate} />
        <span className="break-words">{application.candidate?.fullName ?? 'Ứng viên'}</span>
      </Link>
    ),
  },
  { header: 'Trạng thái', cell: (application) => <ApplicationStatusLabel className="max-w-36" status={application.status} /> },
  { header: 'Nguồn', className: 'whitespace-nowrap', cell: (application) => <SourceChip source={application.source} /> },
  { header: 'Người phụ trách', cell: (application) => <AssigneeChip className="max-w-40" compact recruiter={application.assignedRecruiter} /> },
  { header: 'Ngày nộp', className: 'whitespace-nowrap tabular-nums', cell: (application) => formatDay(application.appliedAt) },
  { header: 'Cập nhật', className: 'whitespace-nowrap tabular-nums', cell: (application) => formatDay(application.updatedAt) },
  {
    header: 'Phân công',
    cell: (application) => {
      if (!canManage(application)) return <span className="text-muted-foreground">—</span>
      const assigned = Boolean(application.assignedRecruiterCompanyMemberId)
      return (
        <div className="flex flex-wrap gap-1.5">
          <Button onClick={() => onAction('assign', application)} size="sm" type="button" variant={assigned ? 'outline' : 'default'}>
            {assigned ? 'Đổi người' : 'Phân công'}
          </Button>
          {assigned && (
            <Button onClick={() => onAction('unassign', application)} size="sm" type="button" variant="outline">
              Bỏ phân công
            </Button>
          )}
        </div>
      )
    },
  },
]

function JobApplicationsTab({ canAssign = false, job, membershipId }) {
  const jobId = job.id
  const [action, setAction] = useState(null)
  const [busy, setBusy] = useState(false)
  const { search, setFilters, setPage, reset } = useListSearch(SEARCH_SPEC)
  const keyword = useDebouncedValue(search.q)
  const params = useMemo(() => {
    const assignee = /^([a-fA-F0-9]{24}|NONE)$/.test(search.assigneeCompanyMemberId)
      ? search.assigneeCompanyMemberId
      : ''
    return { jobId, query: toListQuery({ ...search, q: keyword, assigneeCompanyMemberId: assignee }) }
  }, [jobId, search, keyword])
  const { data, loading, error, reload } = useResource(loadApplications, params)
  const team = useResource(loadTeamOrNull, jobId)
  const members = [
    team.data?.team?.primaryRecruiter,
    ...(team.data?.team?.supportingRecruiters ?? []),
  ].filter(Boolean)
  const jobAssignable = canAssign && ASSIGNABLE_JOB_STATUSES.includes(getEffectiveJobStatus(job))
  const columns = useMemo(
    () =>
      getColumns(
        (application) => jobAssignable && !TERMINAL_STATUSES.includes(application.status),
        (mode, application) => setAction({ mode, application }),
      ),
    [jobAssignable],
  )
  const unassign = async () => {
    const { application } = action
    setBusy(true)
    try {
      await unassignApplicationApi(jobId, application.id, {
        expectedAssigneeCompanyMemberId: application.assignedRecruiterCompanyMemberId,
        expectedVersion: application.version,
      })
      toast.success('Đã bỏ phân công.')
    } catch (error) {
      toast.error(toRecruiterErrorMessage(error))
    } finally {
      reload()
      setBusy(false)
      setAction(null)
    }
  }
  const hasFilters = Boolean(search.q || search.status || search.source || search.assigneeCompanyMemberId)

  let body
  if (loading) body = <ListSkeleton label="Đang tải hồ sơ" />
  else if (error) body = <ErrorState error={error} onRetry={reload} />
  else if (data.applications.length === 0) {
    body = (
      <StateMessage
        action={
          hasFilters ? (
            <Button onClick={reset} size="sm" type="button" variant="outline">
              Xóa bộ lọc
            </Button>
          ) : null
        }
        description={hasFilters ? 'Không có hồ sơ nào khớp với bộ lọc.' : 'Job này chưa nhận được hồ sơ nào.'}
        icon={Inbox}
        title={hasFilters ? 'Không có kết quả' : 'Chưa có hồ sơ'}
      />
    )
  } else {
    body = (
      <>
        <DataTable
          columns={columns}
          className="min-w-0"
          label="Bảng ứng viên"
          rowKey={(application) => application.id}
          rowTo={toApplicationPath}
          rows={data.applications}
        />
        <Pager onPageChange={setPage} pagination={data.pagination} unit="hồ sơ" />
      </>
    )
  }

  return (
    <div className="space-y-4">
      <FilterBar>
        <SearchInput label="Tìm theo tên ứng viên" onChange={(q) => setFilters({ q })} value={search.q} />
        <div className="grid gap-3 sm:grid-cols-2 lg:flex">
          <SelectDropdown
            ariaLabel="Lọc theo trạng thái"
            className="lg:w-44"
            onChange={(status) => setFilters({ status })}
            options={[
              { value: '', label: 'Mọi trạng thái' },
              ...PIPELINE_STATUSES.map((value) => ({ value, label: APPLICATION_STATUS_LABEL[value] })),
            ]}
            value={search.status}
          />
          <SelectDropdown
            ariaLabel="Lọc theo nguồn"
            className="lg:w-36"
            onChange={(source) => setFilters({ source })}
            options={SOURCE_OPTIONS}
            value={search.source}
          />
          <SelectDropdown
            ariaLabel="Lọc theo người xử lý"
            className="lg:w-44"
            onChange={(assigneeCompanyMemberId) => setFilters({ assigneeCompanyMemberId })}
            options={[
              { value: '', label: 'Mọi người xử lý' },
              { value: UNASSIGNED, label: 'Chưa phân công' },
              ...members.map((member) => ({ value: member.companyMemberId, label: member.fullName })),
            ]}
            value={search.assigneeCompanyMemberId}
          />
          <SelectDropdown
            ariaLabel="Sắp xếp"
            className="lg:w-40"
            onChange={(sort) => setFilters({ sort })}
            options={SORT_OPTIONS}
            value={search.sort}
          />
        </div>
      </FilterBar>
      <ListCard label="Danh sách ứng viên">{body}</ListCard>
      {action?.mode === 'assign' && (
        <AssignDialog
          application={action.application}
          jobId={jobId}
          membershipId={membershipId}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null)
            reload()
          }}
        />
      )}
      <ConfirmDialog
        busy={busy}
        confirmLabel="Bỏ phân công"
        description="Hồ sơ trở về trạng thái chưa phân công và tạm dừng xử lý, trò chuyện."
        destructive
        onCancel={() => setAction(null)}
        onConfirm={unassign}
        open={action?.mode === 'unassign'}
        title="Bỏ phân công hồ sơ?"
      />
    </div>
  )
}

export default JobApplicationsTab
