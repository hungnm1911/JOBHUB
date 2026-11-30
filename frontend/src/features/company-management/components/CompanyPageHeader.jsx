import { ArrowLeft, Building2 } from 'lucide-react'
import { Link } from 'react-router-dom'

import PageHeader from '@/components/common/PageHeader'

// Manager presentation stays local; queries and business actions remain with each screen.
function CompanyPageHeader({
  title,
  description,
  actions,
  eyebrow = 'Quản lý doanh nghiệp',
  backTo,
  backLabel,
  children,
  tone = 'info',
}) {
  return (
    <header
      data-cm-tone={tone}
      className="cm-page-header relative overflow-hidden rounded-xl border px-5 py-5 sm:px-6 sm:py-6"
    >
      <div
        aria-hidden="true"
        className="cm-accent-rail absolute inset-y-0 left-0 w-1"
      />
      {backTo && (
        <Link
          className="mb-4 inline-flex min-h-8 items-center gap-2 rounded-sm text-sm text-muted-foreground outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          to={backTo}
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          {backLabel}
        </Link>
      )}
      <div className="cm-accent-text mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide">
        <Building2 aria-hidden="true" className="size-3.5" />
        <span>{eyebrow}</span>
      </div>
      <PageHeader title={title} description={description} actions={actions} />
      {children && <div className="mt-5 border-t pt-4">{children}</div>}
    </header>
  )
}

export default CompanyPageHeader
