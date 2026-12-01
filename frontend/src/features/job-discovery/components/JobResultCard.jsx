import { Building2, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

import {
  EMPLOYMENT_TYPE_LABEL,
  EXPERIENCE_LEVEL_LABEL,
  formatProvince,
  formatRelativeTime,
  formatSalary,
  formatWorkModes,
  getJobTags,
} from '../utils'
import CompanyLogo from './CompanyLogo'

function JobResultCard({ job, provinceNameByCode, action }) {
  const locationParts = [formatProvince(job.location, provinceNameByCode), formatWorkModes(job.workModes)]
    .filter(Boolean)
    .join(' • ')
  const facts = [
    EMPLOYMENT_TYPE_LABEL[job.employmentType],
    job.experienceLevel ? EXPERIENCE_LEVEL_LABEL[job.experienceLevel.code] : null,
  ].filter(Boolean)
  const tags = getJobTags(job, 4)
  const publishedAgo = formatRelativeTime(job.publishedAt)

  return (
    <article className="group flex gap-4 rounded-xl border border-border border-l-4 border-l-primary/70 bg-card p-5 shadow-xs transition-all hover:border-primary/45 hover:border-l-primary hover:shadow-md">
      <Link
        aria-label={`Xem việc làm ${job.title}`}
        className="h-fit shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        to={`/jobs/${job.id}`}
      >
        <CompanyLogo company={job.company} />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-base font-bold leading-snug tracking-tight text-foreground sm:text-[17px]">
              <Link
                className="rounded-sm transition-colors outline-none group-hover:text-primary hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                to={`/jobs/${job.id}`}
              >
                {job.title}
              </Link>
            </h3>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground sm:text-[13px]">
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Building2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground/80" />
                <Link
                  className="truncate rounded-sm font-medium text-muted-foreground transition-colors outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  to={`/companies/${job.company.id}`}
                >
                  {job.company.name}
                </Link>
              </span>
              {locationParts && (
                <span className="inline-flex items-center gap-1">
                  <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-primary/70" />
                  {locationParts}
                </span>
              )}
            </p>
          </div>
          <p className="w-fit shrink-0 rounded-full bg-success px-3 py-1 text-sm font-semibold whitespace-nowrap text-success-foreground">
            {formatSalary(job.salary)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {facts.map((fact) => (
            <span className="rounded-md border px-2 py-0.5 font-medium" key={fact}>
              {fact}
            </span>
          ))}
          {publishedAgo && <span className="text-muted-foreground">• Đăng {publishedAgo}</span>}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          {tags.length > 0 ? (
            <ul aria-label="Danh mục" className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <li className="rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground" key={tag}>
                  {tag}
                </li>
              ))}
            </ul>
          ) : (
            <span />
          )}
          {action}
        </div>
      </div>
    </article>
  )
}

export default JobResultCard
