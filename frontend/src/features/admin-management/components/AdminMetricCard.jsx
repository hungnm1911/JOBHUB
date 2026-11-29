import { cn } from '@/lib/utils'
import { formatAdminNumber } from '../admin-presentation'
function AdminMetricCard({ title, value, description, icon: Icon, className }) {
  return (
    <section className={cn('admin-metric', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
        {Icon && (
          <span className="admin-metric-icon">
            <Icon aria-hidden="true" className="size-[18px]" />
          </span>
        )}
      </div>
      <p className="admin-metric-value">
        {value === undefined ? '—' : formatAdminNumber(value)}
      </p>
      <p className="text-xs leading-5 text-muted-foreground">{description}</p>
    </section>
  )
}
export default AdminMetricCard
