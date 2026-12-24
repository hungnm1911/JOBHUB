import { ArrowRight, UserPlus, UserRoundPen } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { listJobApplicationsApi } from '@/apis/recruiter-application.api'
import { ErrorState, ListSkeleton } from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'
import { selectMembership } from '@/features/authentication/slice'
import { useAppSelector } from '@/store/hooks'

import { useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { TERMINAL_STATUSES, formatDay } from '../utils'
import { AssigneeChip } from './ApplicationChips'
import ApplicationStatusLabel from './ApplicationStatusLabel'
import AssignDialog from './AssignDialog'
import { Avatar, SearchInput } from './Panel'

const PREVIEW_LIMIT = 5

const loadPreview = ({ jobId, q, status }) =>
  listJobApplicationsApi(jobId, {
    page: 1,
    limit: PREVIEW_LIMIT,
    sort: '-createdAt',
    ...(q ? { q } : {}),
    ...(status ? { status } : {}),
  })

// Latest Applications of a Job the actor is Primary of, with assignment in place.
function JobApplicationsPreview({ id, job, onChanged, status = '' }) {
  const membership = useAppSelector(selectMembership)
  const [keyword, setKeyword] = useState('')
  const q = useDebouncedValue(keyword.trim())
  const params = useMemo(() => ({ jobId: job.id, q, status }), [job.id, q, status])
  const { data, loading, refreshing, error, reload } = useResource(loadPreview, params)
  const total = data?.pagination?.total ?? 0
  const [assigning, setAssigning] = useState(null)

  let content
  if (loading) content = <ListSkeleton label="Đang tải hồ sơ của Job" rows={2} />
  else if (error) content = <ErrorState className="py-6" error={error} onRetry={reload} />
  else if (data.applications.length === 0) {
    content = (
      <p className="px-3 py-4 text-sm text-muted-foreground">
        {q || status ? 'Không có hồ sơ nào khớp bộ lọc.' : 'Job này chưa có hồ sơ.'}
      </p>
    )
  } else {
    content = (
      <>
        <ul className="space-y-2 p-2.5">
          {data.applications.map((application) => {
            const name = application.candidate?.fullName ?? 'Ứng viên'
            const assigned = Boolean(application.assignedRecruiterCompanyMemberId)
            return (
              <li
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-lg border bg-card px-3.5 py-2.5 shadow-2xs sm:grid-cols-[minmax(0,1fr)_11rem_12rem_2.25rem]"
                key={application.id}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-8" person={application.candidate} />
                  <div className="min-w-0">
                    <Link
                      className="rounded-sm text-sm font-semibold break-words outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                      to={`/recruiter/jobs/${job.id}/applications/${application.id}`}
                    >
                      {name}
                    </Link>
                    <p className="text-xs text-muted-foreground">Nộp ngày {formatDay(application.appliedAt)}</p>
                  </div>
                </div>
                <div className="justify-self-end sm:justify-self-start">
                  <ApplicationStatusLabel status={application.status} />
                </div>
                <AssigneeChip className="min-w-0" compact recruiter={application.assignedRecruiter} />
                <div className="justify-self-end">
                  {TERMINAL_STATUSES.includes(application.status) ? null : (
                    <Button
                      aria-label={`${assigned ? 'Đổi người xử lý' : 'Phân công'} hồ sơ của ${name}`}
                      className="size-9"
                      disabled={refreshing}
                      onClick={() => setAssigning(application)}
                      size="icon"
                      title={assigned ? 'Đổi người xử lý' : 'Phân công'}
                      type="button"
                      variant={assigned ? 'ghost' : 'default'}
                    >
                      {assigned ? (
                        <UserRoundPen aria-hidden="true" className="size-4" />
                      ) : (
                        <UserPlus aria-hidden="true" className="size-4" />
                      )}
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        {total > data.applications.length && (
          <Link
            className="flex items-center justify-center gap-1.5 border-t px-3 py-2.5 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            to={`/recruiter/jobs/${job.id}?tab=applications${q ? `&q=${encodeURIComponent(q)}` : ''}${status ? `&status=${encodeURIComponent(status)}` : ''}`}
          >
            Xem tất cả {total} hồ sơ
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        )}
      </>
    )
  }

  return (
    <section aria-label={`Hồ sơ của ${job.title || 'Job'}`} className="overflow-hidden rounded-xl border bg-secondary/35" id={id}>
      {/* Only Jobs with more Applications than the preview shows need a search. */}
      {(keyword || status || total > PREVIEW_LIMIT) && (
        <div className="border-b bg-card/70 p-2.5">
          <SearchInput label="Tìm theo tên ứng viên" onChange={setKeyword} value={keyword} />
        </div>
      )}
      {content}
      {assigning && (
        <AssignDialog
          application={assigning}
          jobId={job.id}
          membershipId={membership?.id ?? null}
          onClose={() => setAssigning(null)}
          onDone={() => {
            setAssigning(null)
            reload()
            onChanged?.()
          }}
        />
      )}
    </section>
  )
}

export default JobApplicationsPreview
