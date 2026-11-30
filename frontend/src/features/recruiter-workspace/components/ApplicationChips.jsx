import { APPLICATION_SOURCE_LABEL } from '@/features/candidate-applications/utils'
import { cn } from '@/lib/utils'

import { APPLICATION_SOURCE_TONE } from '../status-styles'
import { Avatar } from './Panel'

function SourceChip({ source }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-xs font-semibold',
        APPLICATION_SOURCE_TONE[source] ?? 'border-slate-200 bg-slate-100 text-slate-700',
      )}
    >
      {APPLICATION_SOURCE_LABEL[source] ?? source}
    </span>
  )
}

// `compact` keeps one line for aligned rows; the job title moves to the tooltip.
function AssigneeChip({ recruiter, className, compact = false }) {
  if (!recruiter) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center rounded-md border border-amber-300/80 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900',
          className,
        )}
      >
        Chưa phân công
      </span>
    )
  }
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 text-xs',
        className,
      )}
    >
      <Avatar className="size-5 text-[0.5625rem]" person={recruiter} />
      <span
        className={cn('min-w-0', compact ? 'truncate' : 'break-words')}
        title={compact ? [recruiter.fullName, recruiter.jobTitle].filter(Boolean).join(' · ') : undefined}
      >
        <span className="font-medium">{recruiter.fullName ?? 'Nhà tuyển dụng'}</span>
        {!compact && recruiter.jobTitle ? ` · ${recruiter.jobTitle}` : ''}
      </span>
    </span>
  )
}

export { AssigneeChip, SourceChip }
