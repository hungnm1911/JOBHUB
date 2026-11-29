const STATUS_LABELS = Object.freeze({
  ACTIVE: 'Hoạt động',
  LOCKED: 'Đã khóa',
  TERMINATED: 'Đã chấm dứt',
  PENDING_ACTIVATION: 'Chờ kích hoạt',
  NOT_SUBMITTED: 'Chưa gửi',
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  INACTIVE: 'Chưa hoạt động',
  CANDIDATE: 'Ứng viên',
  COMPANY_MANAGER: 'Quản lý doanh nghiệp',
  RECRUITER: 'Recruiter',
  PLATFORM_ADMIN: 'Quản trị viên',
  DRAFT: 'Bản nháp',
  PENDING_APPROVAL: 'Chờ duyệt',
  PUBLISHED: 'Đang tuyển',
  CLOSED: 'Đã đóng',
  EXPIRED: 'Hết hạn',
  COMPLETE: 'Đã phân phối',
  APPLIED: 'Đã ứng tuyển',
  SCREENING: 'Sàng lọc',
  CONTACTED: 'Đã liên hệ',
  INTERVIEW_SCHEDULED: 'Đã lên lịch',
  INTERVIEW_COMPLETED: 'Đã phỏng vấn',
  HIRED: 'Đã tuyển',
  WITHDRAWN: 'Đã rút',
  UNRESOLVED: 'Chưa xác định',
})
const STATE_COLORS = Object.freeze({
  ACTIVE: 'var(--admin-chart-3)',
  LOCKED: 'var(--destructive)',
  TERMINATED: 'var(--admin-chart-6)',
  PENDING_ACTIVATION: 'var(--admin-chart-4)',
  PENDING: 'var(--admin-chart-4)',
  PENDING_APPROVAL: 'var(--admin-chart-4)',
  NOT_SUBMITTED: 'var(--admin-chart-6)',
  INACTIVE: 'var(--admin-chart-6)',
  DRAFT: 'var(--admin-chart-6)',
  APPROVED: 'var(--admin-chart-1)',
  PUBLISHED: 'var(--admin-chart-1)',
  REJECTED: 'var(--destructive)',
  CLOSED: 'var(--admin-chart-6)',
  EXPIRED: 'var(--admin-chart-6)',
  HIRED: 'var(--admin-chart-3)',
  WITHDRAWN: 'var(--admin-chart-6)',
})
const NUMBER_FORMAT = new Intl.NumberFormat('vi-VN')
function formatAdminNumber(value) {
  return NUMBER_FORMAT.format(value)
}
function getAdminStatusLabel(value) {
  return STATUS_LABELS[value] ?? value ?? '—'
}
function getAdminStatusTone(value) {
  if (['LOCKED', 'TERMINATED', 'REJECTED'].includes(value)) return 'danger'
  if (['ACTIVE', 'APPROVED', 'COMPLETE', 'PUBLISHED', 'HIRED'].includes(value))
    return 'success'
  if (['PENDING', 'PENDING_APPROVAL', 'PENDING_ACTIVATION'].includes(value))
    return 'warning'
  return 'neutral'
}
// Presentation only: counts and statuses come from the existing statistics API.
function toBreakdownRows(values) {
  const total = Object.values(values).reduce((sum, value) => sum + value, 0)
  return Object.entries(values).map(([code, value], index) => ({
    key: `segment-${index}`,
    code,
    label: getAdminStatusLabel(code),
    value,
    percentage: total === 0 ? 0 : (value / total) * 100,
    color: STATE_COLORS[code] ?? `var(--admin-chart-${(index % 6) + 1})`,
    fill: `var(--color-segment-${index})`,
  }))
}
export {
  formatAdminNumber,
  getAdminStatusLabel,
  getAdminStatusTone,
  toBreakdownRows,
}
