import { ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { listMyApplicationsApi } from '@/apis/recruiter-application.api'
import { ErrorState, ListSkeleton } from '@/components/common/ListStates'

import { useDebouncedValue } from '../hooks/useListSearch'
import useResource from '../hooks/useResource'
import { formatDay } from '../utils'
import ApplicationStatusLabel from './ApplicationStatusLabel'
import { Avatar, SearchInput } from './Panel'

const PREVIEW_LIMIT = 5

const loadPreview = ({ jobId, q }) =>
  listMyApplicationsApi({ jobId, page: 1, limit: PREVIEW_LIMIT, sort: '-createdAt', ...(q ? { q } : {}) })

// A Supporting Recruiter only reads the Applications of this Job that are assigned to them.
function MyJobApplicationsPreview({ id, job }) {
  const [keyword, setKeyword] = useState('')
  const q = useDebouncedValue(keyword.trim())
  const params = useMemo(() => ({ jobId: job.id, q }), [job.id, q])
  const { data, loading, error, reload } = useResource(loadPreview, params)
  const total = data?.pagination?.total ?? 0

  let content
  if (loading) content = <ListSkeleton label="Đang tải hồ sơ của Job" rows={2} />
  else if (error) content = <ErrorState className="py-6" error={error} onRetry={reload} />
  else if (data.applications.length === 0) {
    content = (
      <p className="px-3 py-4 text-sm text-muted-foreground">
        {q ? `Không có hồ sơ nào khớp “${q}”.` : 'Bạn chưa được giao hồ sơ nào trong Job này.'}
      </p>
    )
  } else {
    content = (
      <>
        <ul className="space-y-2 p-2.5">
          {data.applications.map((application) => (
            <li key={application.id}>
              <Link
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-lg border bg-card px-3.5 py-2.5 shadow-2xs transition-colors outline-none hover:border-primary/40 hover:bg-primary/[0.02] focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,1fr)_11rem_6.5rem]"
                to={`/recruiter/my-applications/${application.id}`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-8" person={application.candidate} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold break-words">
                      {application.candidate?.fullName ?? 'Ứng viên'}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      Nộp ngày {formatDay(application.appliedAt)}
                    </span>
                  </span>
                </span>
                <span className="justify-self-end sm:justify-self-start">
                  <ApplicationStatusLabel status={application.status} />
                </span>
                <span className="hidden items-center justify-end gap-1 text-sm font-medium text-primary sm:flex">
                  Xử lý
                  <ArrowRight aria-hidden="true" className="size-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {total > data.applications.length && (
          <Link
            className="flex items-center justify-center gap-1.5 border-t px-3 py-2.5 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            to={`/recruiter/my-applications?jobId=${job.id}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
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
      {(keyword || total > PREVIEW_LIMIT) && (
        <div className="border-b bg-card/70 p-2.5">
          <SearchInput label="Tìm theo tên ứng viên" onChange={setKeyword} value={keyword} />
        </div>
      )}
      {content}
    </section>
  )
}

export default MyJobApplicationsPreview
