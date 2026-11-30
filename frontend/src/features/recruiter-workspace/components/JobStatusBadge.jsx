import { cn } from '@/lib/utils'

import { JOB_STAGE_THEME } from '../status-styles'
import { JOB_ROLE, JOB_ROLE_LABEL, JOB_STATUS_LABEL } from '../utils'

function JobStatusLabel({ status, className }) {
  const theme = JOB_STAGE_THEME[status]
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        theme?.badge ?? 'border-slate-300 bg-slate-100 text-slate-700',
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-2 rounded-full', theme?.dot ?? 'bg-slate-400')} />
      {JOB_STATUS_LABEL[status] ?? status}
    </span>
  )
}

function JobStatusBadge({ status, className }) {
  return <JobStatusLabel className={className} status={status} />
}

function JobRoleChip({ role, className }) {
  if (role !== JOB_ROLE.PRIMARY && role !== JOB_ROLE.SUPPORTING) {
    return null
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        role === JOB_ROLE.PRIMARY
          ? 'border-blue-300/80 bg-blue-50 text-blue-800'
          : 'border-teal-300/80 bg-teal-50 text-teal-800',
        className,
      )}
    >
      {JOB_ROLE_LABEL[role]}
    </span>
  )
}

export { JobRoleChip, JobStatusLabel }
export default JobStatusBadge
