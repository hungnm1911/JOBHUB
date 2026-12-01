import { ArrowUpRight, CheckCircle2, Clock3, Mail } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { directApplyApi } from '@/apis/application.api'
import { Button } from '@/components/ui/button'
import usePostLoginIntent from '@/features/authentication/hooks/usePostLoginIntent'
import { POST_LOGIN_INTENT, toLoginNavigationState } from '@/features/authentication/utils'
import { cn } from '@/lib/utils'
import { API_ERROR_MESSAGE, APPLICATION_STATUS, USER_ROLE } from '@/utils/constant'

import ApplyJobDialog from './ApplyJobDialog'

const IN_PROGRESS_STATUSES = new Set([
  APPLICATION_STATUS.APPLIED,
  APPLICATION_STATUS.SCREENING,
  APPLICATION_STATUS.CONTACTED,
  APPLICATION_STATUS.INTERVIEW_SCHEDULED,
  APPLICATION_STATUS.OFFER,
])

function resolveBlockedApplyState({ applicationStatus, applicationId, pendingInvitationId }) {
  if (applicationStatus) {
    if (IN_PROGRESS_STATUSES.has(applicationStatus)) {
      return {
        label: 'Đang ứng tuyển',
        title: 'Bạn đang trong quá trình ứng tuyển vị trí này',
        icon: Clock3,
        tone: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800',
        shortcutHref: applicationId
          ? `/candidate/applications/${encodeURIComponent(applicationId)}`
          : '/candidate/applications',
        shortcutLabel: 'Xem đơn',
      }
    }
    if (applicationStatus === APPLICATION_STATUS.HIRED) {
      return {
        label: 'Đã trúng tuyển',
        title: 'Bạn đã trúng tuyển vị trí này',
        icon: CheckCircle2,
        tone: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-800',
        shortcutHref: applicationId
          ? `/candidate/applications/${encodeURIComponent(applicationId)}`
          : '/candidate/applications',
        shortcutLabel: 'Xem đơn',
      }
    }
    if (applicationStatus === APPLICATION_STATUS.WITHDRAWN) {
      return {
        label: 'Đã rút đơn',
        title: 'Bạn đã rút đơn ứng tuyển vị trí này',
        icon: CheckCircle2,
        tone: 'border-border bg-muted text-muted-foreground',
        shortcutHref: applicationId
          ? `/candidate/applications/${encodeURIComponent(applicationId)}`
          : '/candidate/applications',
        shortcutLabel: 'Xem đơn',
      }
    }
    return {
      label: 'Đã ứng tuyển',
      title: 'Bạn đã nộp hồ sơ cho vị trí này',
      icon: CheckCircle2,
      tone: 'border-border bg-muted text-muted-foreground',
      shortcutHref: applicationId
        ? `/candidate/applications/${encodeURIComponent(applicationId)}`
        : '/candidate/applications',
      shortcutLabel: 'Xem đơn',
    }
  }

  if (pendingInvitationId) {
    return {
      label: 'Đã nhận lời mời',
      title: 'Bạn đang có một lời mời ứng tuyển chờ phản hồi cho vị trí này',
      icon: Mail,
      tone: 'border-violet-500/35 bg-violet-500/10 text-violet-800',
      shortcutHref: `/candidate/invitations?invitationId=${encodeURIComponent(pendingInvitationId)}`,
      shortcutLabel: 'Phản hồi lời mời',
    }
  }

  return null
}

function toApplyErrorState(error) {
  if (error?.status === 409) {
    if (/pending.*invitation/i.test(String(error?.message ?? ''))) {
      return {
        message:
          'Bạn đang có một lời mời ứng tuyển chờ phản hồi cho công việc này. Vui lòng Chấp nhận hoặc Từ chối lời mời thay vì nộp đơn mới.',
        hasPendingInvitation: true,
      }
    }
    return { message: API_ERROR_MESSAGE.APPLICATION_ALREADY_EXISTS, hasPendingInvitation: false }
  }

  if (error?.status === 404) {
    return { message: API_ERROR_MESSAGE.JOB_NOT_ACCEPTING_APPLICATIONS, hasPendingInvitation: false }
  }

  return { message: error?.message ?? API_ERROR_MESSAGE.UNEXPECTED, hasPendingInvitation: false }
}

function ApplyJobButton({
  jobId,
  jobTitle,
  acceptingApplications = true,
  viewer,
  viewerApplication = null,
  viewerPendingInvitationId = null,
  revealOnHover = false,
  showStatusShortcut = false,
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const resumeApply = usePostLoginIntent(POST_LOGIN_INTENT.APPLY_JOB, jobId)
  const [requestedOpen, setRequestedOpen] = useState(false)
  const [dismissedResume, setDismissedResume] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorState, setErrorState] = useState(null)
  const [localAppliedId, setLocalAppliedId] = useState(null)
  const isGuest = !viewer.role

  const blockedState = !isGuest
    ? resolveBlockedApplyState({
        applicationStatus: localAppliedId ? APPLICATION_STATUS.APPLIED : viewerApplication?.status,
        applicationId: localAppliedId ?? viewerApplication?.id,
        pendingInvitationId: viewerPendingInvitationId,
      })
    : null

  const open =
    !blockedState &&
    (requestedOpen || (resumeApply && viewer.resolved && !isGuest && !dismissedResume))

  if (
    !viewer.resolved ||
    (viewer.role && viewer.role !== USER_ROLE.CANDIDATE) ||
    !acceptingApplications
  ) {
    return null
  }

  if (blockedState) {
    const BlockedIcon = blockedState.icon
    return (
      <>
        <Button
          aria-label={`${blockedState.label} ${jobTitle}`}
          className={cn(
            'relative z-10 h-9 cursor-not-allowed gap-1.5 border px-3 text-xs font-semibold disabled:opacity-100',
            blockedState.tone,
          )}
          disabled
          size="sm"
          title={blockedState.title}
          type="button"
          variant="outline"
        >
          <BlockedIcon aria-hidden="true" className="size-3.5 shrink-0" />
          {blockedState.label}
        </Button>
        {showStatusShortcut && blockedState.shortcutHref ? (
          <Button asChild className="relative z-10 h-9 px-2.5 text-xs font-semibold" size="sm" variant="ghost">
            <Link to={blockedState.shortcutHref}>
              {blockedState.shortcutLabel}
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </Link>
          </Button>
        ) : null}
      </>
    )
  }

  const handleClick = (event) => {
    event.preventDefault()
    event.stopPropagation()

    if (isGuest) {
      navigate('/login', {
        state: toLoginNavigationState(location, { type: POST_LOGIN_INTENT.APPLY_JOB, jobId }),
      })
      return
    }

    setErrorState(null)
    setRequestedOpen(true)
  }

  const handleConfirm = async (candidateCvId) => {
    setSubmitting(true)
    setErrorState(null)

    try {
      const response = await directApplyApi({ jobId, candidateCvId })
      setLocalAppliedId(response?.application?.id ?? 'applied')
      setRequestedOpen(false)
      setDismissedResume(true)
      toast.success('Đã gửi hồ sơ ứng tuyển')
    } catch (applyError) {
      setErrorState(toApplyErrorState(applyError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button
        aria-label={isGuest ? 'Đăng nhập để ứng tuyển' : `Ứng tuyển ${jobTitle}`}
        className={cn(
          'relative z-10 h-9 px-3 text-xs font-semibold',
          revealOnHover &&
            'opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100',
        )}
        onClick={handleClick}
        size="sm"
        title={isGuest ? 'Hãy đăng nhập để ứng tuyển' : 'Ứng tuyển'}
        type="button"
      >
        Ứng tuyển
      </Button>

      {open && (
        <ApplyJobDialog
          error={errorState?.message ?? null}
          hasPendingInvitation={Boolean(errorState?.hasPendingInvitation)}
          jobTitle={jobTitle}
          onClose={() => {
            if (!submitting) {
              setRequestedOpen(false)
              setDismissedResume(true)
            }
          }}
          onConfirm={handleConfirm}
          submitting={submitting}
        />
      )}
    </>
  )
}

export default ApplyJobButton
