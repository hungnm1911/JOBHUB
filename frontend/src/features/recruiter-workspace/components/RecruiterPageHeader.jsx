import { ChevronRight } from 'lucide-react'
import { Fragment } from 'react'
import { Link } from 'react-router-dom'

import { DotPattern } from '@/components/ui/dot-pattern'
import { cn } from '@/lib/utils'

function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Đường dẫn">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs sm:text-sm">
        {items.map((item, index) => (
          <Fragment key={`${index}-${item.label}`}>
            {index > 0 && (
              <li aria-hidden="true" className="text-muted-foreground/70">
                <ChevronRight className="size-3.5" />
              </li>
            )}
            <li className="min-w-0">
              {item.to ? (
                <Link
                  className="inline-flex min-h-6 items-center rounded-sm text-muted-foreground transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
                  to={item.to}
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="font-medium text-foreground break-words">
                  {item.label}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}

// Opens every recruiter screen on the page itself. `children` (tabs) sit on the bottom hairline.
function RecruiterPageHeader({
  breadcrumbs,
  leading,
  title,
  badges,
  description,
  actions,
  variant = 'banner',
  children,
}) {
  // A lone title needs no surrounding box.
  if (
    !breadcrumbs &&
    !leading &&
    !badges &&
    !description &&
    !actions &&
    !children &&
    variant === 'default'
  ) {
    return <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
  }

  const isBanner = variant === 'banner'

  return (
    <header
      className={cn(
        isBanner
          ? cn(
              'relative overflow-hidden rounded-2xl border border-primary/15 bg-linear-to-br from-primary/[0.08] via-sky-500/[0.03] to-card px-5 pt-5 shadow-2xs sm:px-6',
              children ? 'pb-0' : 'pb-5',
            )
          : cn(children && 'border-b'),
      )}
    >
      {isBanner && (
        <DotPattern
          className="fill-primary/20 [mask-image:radial-gradient(380px_circle_at_top_right,white,transparent)]"
          cr={1.1}
          height={18}
          width={18}
        />
      )}
      <div className="relative z-10">
        {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
        <div
          className={cn(
            'flex flex-wrap items-start justify-between gap-4',
            breadcrumbs && 'mt-2.5',
          )}
        >
          <div className="flex min-w-0 items-center gap-3.5">
            {leading}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <h1 className="text-xl font-bold tracking-tight break-words sm:text-2xl">
                  {title}
                </h1>
                {badges}
              </div>
              {description && (
                <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              )}
            </div>
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {children && (
          <div className={cn('mt-5', isBanner && 'border-t border-primary/10 pt-1')}>
            {children}
          </div>
        )}
      </div>
    </header>
  )
}

export default RecruiterPageHeader
