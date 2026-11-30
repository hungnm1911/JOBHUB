import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Inbox,
  TriangleAlert,
  LoaderCircle,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/Input'
import {
  getAdminStatusLabel,
  getAdminStatusTone,
  formatAdminNumber,
} from '../admin-presentation'
function AdminStatus({ value, label }) {
  return (
    <span className={`admin-status admin-status-${getAdminStatusTone(value)}`}>
      {label ?? getAdminStatusLabel(value)}
    </span>
  )
}
function AdminState({ resource, children }) {
  if (resource.loading)
    return (
      <div aria-busy="true" role="status" className="admin-panel p-6">
        <div className="mb-5 flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle
            aria-hidden="true"
            className="size-4 animate-spin motion-reduce:animate-none"
          />
          Đang tải dữ liệu…
        </div>
        <div aria-hidden="true" className="space-y-3">
          {[1, 2, 3].map((key) => (
            <div
              className="h-10 animate-pulse rounded-md bg-secondary motion-reduce:animate-none"
              key={key}
            />
          ))}
        </div>
      </div>
    )
  if (resource.error)
    return (
      <div
        role="alert"
        className="admin-panel flex flex-wrap items-start gap-4 p-6"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-destructive/5 text-destructive">
          <TriangleAlert aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Không thể tải dữ liệu</p>
          <p className="mt-1 break-words text-sm text-muted-foreground">
            {resource.error.message}
          </p>
          <Button
            className="mt-4"
            onClick={resource.reload}
            size="sm"
            variant="outline"
          >
            Thử lại
          </Button>
        </div>
      </div>
    )
  return children
}
function AdminTable({ headers, children, empty, actionColumn = false }) {
  return (
    <div
      aria-label="Bảng dữ liệu"
      className="admin-panel overflow-x-auto"
      tabIndex={0}
    >
      <table className="admin-table">
        <thead>
          <tr>
            {headers.map((h, index) => (
              <th
                key={h}
                scope="col"
                className={
                  actionColumn && index === headers.length - 1
                    ? 'w-36 text-center'
                    : undefined
                }
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {empty ? (
            <tr>
              <td colSpan={headers.length}>
                <div className="flex flex-col items-center gap-2 py-12 text-center">
                  <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                    <Inbox aria-hidden="true" className="size-5" />
                  </span>
                  <p className="font-medium">Chưa có kết quả phù hợp</p>
                  <p className="text-sm text-muted-foreground">
                    Thử từ khóa khác hoặc điều chỉnh bộ lọc.
                  </p>
                </div>
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  )
}
function AdminPager({ pagination, onPageChange }) {
  if (!pagination) return null
  const { page, limit, total, totalPages } = pagination
  const start = total === 0 || page > totalPages ? 0 : (page - 1) * limit + 1
  const end = start ? Math.min(page * limit, total) : 0
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-4 text-xs text-muted-foreground">
      <span>
        {formatAdminNumber(start)}–{formatAdminNumber(end)} trong{' '}
        <strong className="font-medium text-foreground">
          {formatAdminNumber(total)}
        </strong>{' '}
        kết quả
      </span>
      <nav aria-label="Phân trang" className="flex items-center gap-3">
        <Button
          aria-label="Trang trước"
          disabled={page <= 1}
          onClick={() =>
            onPageChange(Math.min(page - 1, Math.max(totalPages, 1)))
          }
          size="sm"
          variant="outline"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          <span className="hidden sm:inline">Trước</span>
        </Button>
        <span className="tabular-nums">
          {totalPages ? `Trang ${page}/${totalPages}` : 'Không có trang'}
        </span>
        <Button
          aria-label="Trang sau"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          size="sm"
          variant="outline"
        >
          <span className="hidden sm:inline">Sau</span>
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </nav>
    </div>
  )
}
function AdminSelect({ label, value, onChange, options }) {
  return (
    <label className="grid min-w-0 gap-2 text-xs font-medium text-muted-foreground">
      <span>{label}</span>
      <select
        className="h-10 max-w-full rounded-lg border bg-card px-3 text-sm font-normal text-foreground outline-none focus:ring-2 focus:ring-ring/25"
        onChange={(e) => onChange(e.target.value)}
        value={value}
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {key === text ? getAdminStatusLabel(text) : text}
          </option>
        ))}
      </select>
    </label>
  )
}
function AdminToolbar({ search, setFilters, reload, children }) {
  return (
    <div className="admin-panel flex flex-wrap items-end gap-3 p-4">
      <label className="grid min-w-[160px] flex-1 gap-2 text-xs font-medium text-muted-foreground">
        <span>Tìm kiếm</span>
        <span className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 size-4"
          />
          <Input
            aria-label="Tìm kiếm"
            className="h-10 rounded-lg pr-9 pl-9 font-normal"
            maxLength={200}
            onChange={(e) => setFilters({ q: e.target.value })}
            placeholder="Nhập từ khóa tìm kiếm…"
            value={search.q ?? ''}
          />
          {search.q && (
            <button
              aria-label="Xóa từ khóa"
              className="absolute top-2.5 right-2.5 rounded-sm text-muted-foreground hover:text-foreground"
              onClick={() => setFilters({ q: '' })}
              type="button"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </span>
      </label>
      {children}
      <AdminSelect
        label="Mỗi trang"
        onChange={(limit) => setFilters({ limit })}
        options={['10', '20', '50', '100'].map((v) => [v, v])}
        value={search.limit ?? '20'}
      />
      <Button
        aria-label="Làm mới"
        className="h-10 rounded-lg"
        onClick={reload}
        variant="outline"
      >
        <RefreshCw aria-hidden="true" className="size-4" />
      </Button>
    </div>
  )
}
function AdminDetails({ items }) {
  return (
    <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div className="min-w-0" key={label}>
          <dt className="mb-2 text-xs text-muted-foreground">{label}</dt>
          <dd className="break-words text-sm leading-6 [overflow-wrap:anywhere]">
            {value ?? '—'}
          </dd>
        </div>
      ))}
    </dl>
  )
}
export {
  AdminStatus,
  AdminState,
  AdminTable,
  AdminPager,
  AdminSelect,
  AdminToolbar,
  AdminDetails,
}
