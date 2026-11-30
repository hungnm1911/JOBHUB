import { Eye, FileText, Send } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { MagicCard } from '@/components/ui/magic-card'

import { Avatar } from './Panel'

function SkillChips({ skills }) {
  if (!skills.length) return null
  return (
    <ul aria-label="Kỹ năng" className="flex flex-wrap gap-1.5">
      {skills.map((skill) => (
        <li
          className="rounded-full border border-indigo-200/80 bg-indigo-50/85 px-2.5 py-0.5 text-xs font-semibold text-indigo-900"
          key={skill}
        >
          {skill}
        </li>
      ))}
    </ul>
  )
}

// `from` is the search query string, so the preview can return to the same results.
function CandidateCvCard({ cv, from, onInvite }) {
  return (
    <MagicCard
      as="li"
      className="border-l-[3.5px] border-l-violet-500 p-5 shadow-2xs transition-all hover:border-primary/40 hover:shadow-sm"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <div className="flex min-w-0 flex-1 gap-3.5">
          <Avatar className="size-11" person={{ fullName: cv.candidateName || cv.cvName }} />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base leading-6 font-bold tracking-tight break-words">
                  <Link
                    className="rounded-sm outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                    state={{ cv, from }}
                    to={`/recruiter/candidates/${cv.cvId}`}
                  >
                    {cv.cvName}
                  </Link>
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-800">
                  <FileText aria-hidden="true" className="size-3" />
                  CV công khai
                </span>
              </div>
              <p className="mt-0.5 text-sm font-medium break-words text-muted-foreground">
                {cv.candidateName ?? 'Ứng viên'}
              </p>
            </div>
            {cv.facts.length > 0 && (
              <dl className="grid gap-2 rounded-lg border bg-secondary/35 p-3 sm:grid-cols-2 lg:grid-cols-3">
                {cv.facts.map((fact) => (
                  <div className="min-w-0" key={fact.label}>
                    <dt className="text-[11px] font-medium text-muted-foreground">{fact.label}</dt>
                    <dd className="mt-0.5 text-xs font-semibold break-words sm:text-sm">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <SkillChips skills={cv.skills} />
          </div>
        </div>
        <div className="flex shrink-0 gap-2 md:w-40 md:flex-col">
          <Button
            className="flex-1 md:flex-none"
            onClick={() => onInvite(cv)}
            size="sm"
            type="button"
          >
            <Send aria-hidden="true" className="size-3.5" />
            Mời ứng tuyển
          </Button>
          <Button asChild className="flex-1 md:flex-none" size="sm" variant="outline">
            <Link state={{ cv, from }} to={`/recruiter/candidates/${cv.cvId}`}>
              <Eye aria-hidden="true" className="size-3.5" />
              Xem CV
            </Link>
          </Button>
        </div>
      </div>
    </MagicCard>
  )
}

export { SkillChips }
export default CandidateCvCard
