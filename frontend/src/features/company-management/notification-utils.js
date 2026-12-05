import { NOTIFICATION_TYPE } from '@/utils/constant'

const CM_NOTIFICATION_LABELS = Object.freeze({
  [NOTIFICATION_TYPE.JOB_SUBMITTED_FOR_APPROVAL]: 'Job chờ duyệt',
  [NOTIFICATION_TYPE.RECRUITER_ACTIVATED]: 'Recruiter đã kích hoạt',
  [NOTIFICATION_TYPE.DIRECT_APPLICATION_CREATED]: 'Hồ sơ ứng tuyển mới',
  [NOTIFICATION_TYPE.INVITED_APPLICATION_CREATED]: 'Hồ sơ từ lời mời',
  [NOTIFICATION_TYPE.APPLICATION_UNASSIGNED]: 'Hồ sơ chưa phân công',
  [NOTIFICATION_TYPE.JOB_TEAM_CHANGED]: 'Thay đổi đội tuyển dụng',
  [NOTIFICATION_TYPE.RECRUITER_HANDOVER_COMPLETED]: 'Hoàn tất bàn giao',
  [NOTIFICATION_TYPE.RECRUITER_PRIMARY_RECOVERY_REQUIRED]: 'Primary cần thay thế',
})
const CM_NOTIFICATION_TONES = Object.freeze({
  [NOTIFICATION_TYPE.JOB_SUBMITTED_FOR_APPROVAL]: 'warning',
  [NOTIFICATION_TYPE.RECRUITER_ACTIVATED]: 'success',
  [NOTIFICATION_TYPE.DIRECT_APPLICATION_CREATED]: 'info',
  [NOTIFICATION_TYPE.INVITED_APPLICATION_CREATED]: 'team',
  [NOTIFICATION_TYPE.APPLICATION_UNASSIGNED]: 'warning',
  [NOTIFICATION_TYPE.JOB_TEAM_CHANGED]: 'team',
  [NOTIFICATION_TYPE.RECRUITER_HANDOVER_COMPLETED]: 'success',
  [NOTIFICATION_TYPE.RECRUITER_PRIMARY_RECOVERY_REQUIRED]: 'warning',
})
function getCompanyManagerNotificationMeta(item) {
  const type = item.type
  const base = {
    label: CM_NOTIFICATION_LABELS[type] || 'Thông báo hệ thống',
    tone: CM_NOTIFICATION_TONES[type] || 'info',
    to: null,
    action: null,
  }
  if (type === NOTIFICATION_TYPE.RECRUITER_PRIMARY_RECOVERY_REQUIRED)
    return {
      ...base,
      to: `/company/notifications?recovery=${encodeURIComponent(item._id)}`,
      action: 'Xem trách nhiệm cần xử lý',
    }
  if (
    [
      NOTIFICATION_TYPE.RECRUITER_ACTIVATED,
      NOTIFICATION_TYPE.RECRUITER_HANDOVER_COMPLETED,
    ].includes(type) &&
    item.recruiterUserId
  )
    return {
      ...base,
      to: `/company/recruiters/${encodeURIComponent(item.recruiterUserId)}`,
      action: 'Xem Recruiter',
    }
  if (type === NOTIFICATION_TYPE.JOB_TEAM_CHANGED && item.recruiterUserId)
    return {
      ...base,
      to: `/company/recruiters/${encodeURIComponent(item.recruiterUserId)}`,
      action: 'Xem bàn giao',
    }
  if (!item.jobId) return base
  const tab =
    type === NOTIFICATION_TYPE.JOB_TEAM_CHANGED
      ? '?tab=team'
      : [
            NOTIFICATION_TYPE.DIRECT_APPLICATION_CREATED,
            NOTIFICATION_TYPE.INVITED_APPLICATION_CREATED,
            NOTIFICATION_TYPE.APPLICATION_UNASSIGNED,
          ].includes(type)
        ? '?tab=applications'
        : ''
  return {
    ...base,
    to: `/company/jobs/${encodeURIComponent(item.jobId)}${tab}`,
    action: tab.includes('applications')
      ? 'Phân công hồ sơ'
      : tab
        ? 'Xem đội tuyển dụng'
        : 'Xét duyệt Job',
  }
}
const companyManagerNotificationFilters = Object.entries(CM_NOTIFICATION_LABELS)
export { getCompanyManagerNotificationMeta, companyManagerNotificationFilters }
