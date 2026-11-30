import { APPLICATION_STATUS_LABEL } from '@/features/candidate-dashboard/utils'
import { cn } from '@/lib/utils'

import { APPLICATION_STAGE_THEME } from '../status-styles'

function StatusDot({ status, className }) {
  const theme = APPLICATION_STAGE_THEME[status]
  return (
    <span
      aria-hidden="true"
      className={cn('size-2 shrink-0 rounded-full', theme?.dot ?? 'bg-slate-400', className)}
    />
  )
}

function ApplicationStatusLabel({ status, className }) {
  const theme = APPLICATION_STAGE_THEME[status]
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        theme?.badge ?? 'border-slate-300 bg-slate-100 text-slate-700',
        className,
      )}
    >
      <StatusDot status={status} />
      {APPLICATION_STATUS_LABEL[status] ?? status}
    </span>
  )
}

export { StatusDot }
export default ApplicationStatusLabel
