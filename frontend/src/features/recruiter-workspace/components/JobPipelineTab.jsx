import { UserCheck, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { getJobPipelineWorkspaceApi, getJobTeamApi } from '@/apis/recruiter-job.api'
import { ErrorState, ListSkeleton } from '@/components/common/ListStates'
import { BentoGrid } from '@/components/ui/bento-grid'
import { APPLICATION_STATUS_LABEL } from '@/features/candidate-dashboard/utils'
import { cn } from '@/lib/utils'

import ScrollFade from './ScrollFade'
import useResource from '../hooks/useResource'
import { APPLICATION_STAGE_THEME } from '../status-styles'
import { PIPELINE_STATUSES, formatDay } from '../utils'
import { AssigneeChip, SourceChip } from './ApplicationChips'
import { StatusDot } from './ApplicationStatusLabel'
import { Avatar } from './Panel'

// The team read is refused on ended Jobs; names then come from the Applications only.
const loadTeamOrNull = (jobId) => getJobTeamApi(jobId).catch(() => null)

function indexTeamMembers(team, applications) {
  const byId = new Map()
  const members = [team?.team?.primaryRecruiter, ...(team?.team?.supportingRecruiters ?? [])]
  for (const member of [...members, ...applications.map((item) => item.assignedRecruiter)]) {
    if (member?.fullName) byId.set(member.companyMemberId, member)
  }
  return byId
}

function PipelineCard({ jobId, application, hoverClassName }) {
  return (
    <li>
      <Link
        className={cn(
          'block space-y-2.5 rounded-xl border border-border border-l-[3.5px] border-l-primary/65 bg-card p-3.5 shadow-xs transition-all outline-none hover:-translate-y-0.5 hover:border-l-primary hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0',
          hoverClassName ?? 'hover:border-primary/45',
        )}
        to={`/recruiter/jobs/${jobId}/applications/${application.id}`}
      >
        <span className="flex items-center gap-2.5">
          <Avatar className="size-8" person={application.candidate} />
          <span className="min-w-0 text-sm font-semibold break-words text-foreground">
            {application.candidate?.fullName ?? 'Ứng viên'}
          </span>
        </span>
        <span className="flex flex-wrap items-center justify-between gap-1.5">
          <SourceChip source={application.source} />
          <span className="text-xs text-muted-foreground tabular-nums">Nộp {formatDay(application.appliedAt)}</span>
        </span>
        <span className="flex border-t border-border/60 pt-2">
          <AssigneeChip recruiter={application.assignedRecruiter} />
        </span>
      </Link>
    </li>
  )
}

function PipelineSummary({ data, members, unassignedOnly, onUnassignedOnlyChange }) {
  const total = PIPELINE_STATUSES.reduce((sum, status) => sum + (data.pipeline[status]?.length ?? 0), 0)
  const hasUnassigned = data.unassignedCount > 0

  return (
    <BentoGrid className="auto-rows-auto grid-cols-1 gap-3.5 lg:grid-cols-4">
      <div className="flex flex-col justify-between rounded-2xl border border-blue-200/80 bg-linear-to-br from-primary/[0.08] via-sky-500/[0.03] to-card p-4 lg:col-span-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-muted-foreground">Tổng hồ sơ</p>
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Users aria-hidden="true" className="size-4" />
          </span>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums">{total}</p>
      </div>

      <div
        className={cn(
          'flex flex-col justify-between gap-2.5 rounded-2xl border p-4 lg:col-span-1',
          hasUnassigned
            ? 'border-amber-300/80 bg-linear-to-br from-amber-500/[0.1] to-card'
            : 'border-emerald-200/90 bg-linear-to-br from-emerald-500/[0.08] to-card',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Chưa phân công</p>
            <p
              className={cn(
                'mt-1 text-2xl font-bold tracking-tight tabular-nums',
                hasUnassigned ? 'text-amber-900' : 'text-emerald-800',
              )}
            >
              {data.unassignedCount}
            </p>
          </div>
          <span
            className={cn(
              'flex size-8 items-center justify-center rounded-lg',
              hasUnassigned ? 'bg-amber-200/70 text-amber-900' : 'bg-emerald-200/70 text-emerald-800',
            )}
          >
            <UserCheck aria-hidden="true" className="size-4" />
          </span>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground/85 has-checked:text-primary">
          <input
            checked={unassignedOnly}
            className="size-3.5 accent-primary"
            onChange={(event) => onUnassignedOnlyChange(event.target.checked)}
            type="checkbox"
          />
          Chỉ hiện hồ sơ chưa phân công
        </label>
      </div>

      <section className="flex flex-col justify-between rounded-2xl border bg-card p-4 lg:col-span-2">
        <h2 className="text-xs font-semibold tracking-tight text-muted-foreground">Đang xử lý theo người</h2>
        {data.currentWorkloadByAssignee.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Chưa có hồ sơ nào đang được xử lý.</p>
        ) : (
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {data.currentWorkloadByAssignee.map((entry) => {
              const member = members.get(entry.companyMemberId)
              return (
                <li
                  className="inline-flex min-w-0 items-center gap-2 rounded-xl border bg-secondary/35 py-1 pr-2.5 pl-1.5 text-xs sm:text-sm"
                  key={entry.companyMemberId}
                >
                  <Avatar className="size-6 text-[10px]" person={member} />
                  <span className="min-w-0 font-medium break-words">
                    {member?.fullName ?? 'Nhà tuyển dụng không còn trong đội'}
                  </span>
                  <span className="rounded-md bg-primary/12 px-1.5 py-0.5 text-xs font-bold text-primary tabular-nums">
                    {entry.count}
                    <span className="sr-only"> hồ sơ</span>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </BentoGrid>
  )
}

function JobPipelineTab({ jobId }) {
  const workspace = useResource(getJobPipelineWorkspaceApi, jobId)
  const team = useResource(loadTeamOrNull, jobId)
  const [unassignedOnly, setUnassignedOnly] = useState(false)

  if (workspace.loading) return <ListSkeleton label="Đang tải tiến trình" />
  if (workspace.error) return <ErrorState error={workspace.error} onRetry={workspace.reload} />

  const data = workspace.data
  const unassignedIds = new Set(data.unassignedApplications.map((item) => item.id))
  const members = indexTeamMembers(team.data, data.applications)

  return (
    <div className="space-y-4">
      <PipelineSummary
        data={data}
        members={members}
        onUnassignedOnlyChange={setUnassignedOnly}
        unassignedOnly={unassignedOnly}
      />

      <section aria-labelledby="pipeline-board-heading">
        <h2 className="sr-only" id="pipeline-board-heading">Bảng tiến trình theo trạng thái</h2>
        <ScrollFade aria-label="Hồ sơ theo trạng thái" className="pb-2" role="region" tabIndex={0}>
          <div className="flex min-w-max gap-3.5">
            {PIPELINE_STATUSES.map((status) => {
              const all = data.pipeline[status] ?? []
              const items = unassignedOnly ? all.filter((item) => unassignedIds.has(item.id)) : all
              const theme = APPLICATION_STAGE_THEME[status]
              return (
                <section
                  className={cn(
                    'flex w-72 shrink-0 flex-col overflow-hidden rounded-xl border border-t-[3px]',
                    theme?.column ?? 'border-t-slate-400 bg-secondary/45',
                  )}
                  key={status}
                >
                  <h3
                    className={cn(
                      'flex items-center gap-2 border-b border-border/60 px-3 py-2.5 text-sm font-semibold tracking-tight',
                      theme?.columnHeader,
                    )}
                  >
                    <StatusDot status={status} />
                    <span className="min-w-0 flex-1">{APPLICATION_STATUS_LABEL[status]}</span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-bold tabular-nums',
                        theme?.count ?? 'bg-card text-muted-foreground',
                      )}
                    >
                      {items.length}
                    </span>
                  </h3>
                  <div className="p-2.5">
                    {items.length > 0 ? (
                      <ul className="space-y-2.5">
                        {items.map((application) => (
                          <PipelineCard
                            application={application}
                            hoverClassName={theme?.cardHover}
                            jobId={jobId}
                            key={application.id}
                          />
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-lg border border-dashed border-border/80 bg-card/50 px-3 py-6 text-center text-xs text-muted-foreground">
                        Không có hồ sơ
                      </p>
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        </ScrollFade>
      </section>

    </div>
  )
}

export default JobPipelineTab
