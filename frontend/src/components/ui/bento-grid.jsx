import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { cn } from '@/lib/utils'

const BentoGrid = ({ children, className, ...props }) => {
  return (
    <div
      className={cn('grid w-full auto-rows-[22rem] grid-cols-3 gap-4', className)}
      {...props}
    >
      {children}
    </div>
  )
}

const BentoCard = ({
  name,
  className,
  background,
  Icon,
  iconClassName,
  description,
  href,
  cta,
  ...props
}) => (
  <div
    className={cn(
      'group relative col-span-3 flex flex-col justify-between overflow-hidden rounded-2xl border border-border/80',
      'bg-card transition-all duration-200 hover:border-primary/35 [box-shadow:0_0_0_1px_rgba(15,23,42,.03),0_2px_6px_rgba(15,23,42,.04),0_12px_24px_rgba(15,23,42,.04)]',
      className,
    )}
    {...props}
  >
    {background && <div className="min-h-0 flex-1 border-b border-border/50">{background}</div>}
    {(Icon || name || description || (href && cta)) && (
      <div className="relative z-10 flex flex-col gap-2 p-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2.5">
            {Icon && (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary/70">
                <Icon
                  aria-hidden="true"
                  className={cn('size-5 text-primary', iconClassName)}
                />
              </span>
            )}
            {name && <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">{name}</h2>}
          </div>
          {description && <div className="max-w-xl text-sm leading-relaxed text-muted-foreground">{description}</div>}
        </div>

        {href && cta && (
          <div className="pt-1">
            <Link
              className="inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              to={href}
            >
              <span>{cta}</span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 rtl:rotate-180"
              />
            </Link>
          </div>
        )}
      </div>
    )}

    <div className="pointer-events-none absolute inset-0 transition-colors duration-200 group-hover:bg-primary/[0.015] motion-reduce:transition-none" />
  </div>
)

export { BentoCard, BentoGrid }
