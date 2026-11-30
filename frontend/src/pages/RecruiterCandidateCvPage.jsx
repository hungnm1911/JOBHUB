import { FileText, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'

import { previewSearchCandidateCvApi } from '@/apis/recruiter-sourcing.api'
import { ErrorState } from '@/components/common/ListStates'
import { BlurFade } from '@/components/ui/blur-fade'
import { BorderBeam } from '@/components/ui/border-beam'
import { Button } from '@/components/ui/button'
import { MagicCard } from '@/components/ui/magic-card'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import BackLink from '@/features/recruiter-workspace/components/BackLink'
import { SkillChips } from '@/features/recruiter-workspace/components/CandidateCvCard'
import InviteDialog from '@/features/recruiter-workspace/components/InviteDialog'
import { Avatar } from '@/features/recruiter-workspace/components/Panel'
import PdfPreview from '@/features/recruiter-workspace/components/PdfPreview'
import RecruiterPageHeader from '@/features/recruiter-workspace/components/RecruiterPageHeader'

// The search result travels in router state: there is no endpoint for one CV's metadata.
function MetadataPanel({ cv, canInvite, onInvite }) {
  return (
    <MagicCard
      aria-label="Thông tin CV"
      as="aside"
      className="p-5 shadow-2xs lg:sticky lg:top-24"
    >
      {canInvite && <BorderBeam duration={8} size={64} />}
      <div className="space-y-4">
        {cv ? (
          <>
            <div className="flex items-center gap-3">
              <Avatar className="size-11" person={{ fullName: cv.candidateName || cv.cvName }} />
              <div className="min-w-0">
                <h2 className="text-sm font-bold break-words">{cv.cvName}</h2>
                <p className="text-sm break-words text-muted-foreground">
                  {cv.candidateName ?? 'Ứng viên'}
                </p>
              </div>
            </div>
            <dl className="space-y-2.5 border-t pt-4">
              {cv.facts.map((fact) => (
                <div className="rounded-lg border bg-secondary/35 px-3 py-2" key={fact.label}>
                  <dt className="text-[11px] font-medium text-muted-foreground">{fact.label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold break-words">{fact.value}</dd>
                </div>
              ))}
            </dl>
            {cv.skills.length > 0 && (
              <div className="space-y-2 border-t pt-4">
                <h3 className="text-xs font-semibold text-muted-foreground">Kỹ năng nổi bật</h3>
                <SkillChips skills={cv.skills} />
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Thông tin tóm tắt của CV chỉ hiển thị khi mở từ trang tìm kiếm.
          </p>
        )}

        {canInvite ? (
          <ShimmerButton className="w-full" onClick={onInvite} type="button">
            <Send aria-hidden="true" className="size-4" />
            Mời ứng tuyển
          </ShimmerButton>
        ) : (
          <Button className="w-full" disabled type="button">
            <Send aria-hidden="true" className="size-4" />
            Mời ứng tuyển
          </Button>
        )}
      </div>
    </MagicCard>
  )
}

// V14: preview only; there is no download of a searched CV.
function CandidateCv({ cvId, cv, backTo }) {
  const [view, setView] = useState({ url: null, error: null })
  const [attempt, setAttempt] = useState(0)
  const [inviting, setInviting] = useState(false)

  useEffect(() => {
    let active = true
    let url = null
    previewSearchCandidateCvApi(cvId).then(
      (response) => {
        if (!active) return
        url = URL.createObjectURL(response.data)
        setView({ url, error: null })
      },
      (error) => active && setView({ url: null, error }),
    )
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [cvId, attempt])

  if (view.error) {
    return (
      <div className="space-y-4">
        <BackLink to={backTo}>Quay lại kết quả tìm kiếm</BackLink>
        <div className="overflow-hidden rounded-xl border bg-card">
          <ErrorState error={view.error} onRetry={() => setAttempt((value) => value + 1)} />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <BlurFade duration={0.3}>
        <RecruiterPageHeader
          breadcrumbs={[
            { label: 'Săn ứng viên', to: backTo },
            { label: cv?.cvName ?? 'Xem CV' },
          ]}
          description={
            cv?.candidateName
              ? `Ứng viên: ${cv.candidateName} · Chế độ xem CV trực tuyến`
              : 'Chế độ xem CV trực tuyến'
          }
          leading={
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-violet-200/80 bg-violet-50 text-violet-700 shadow-2xs">
              <FileText aria-hidden="true" className="size-6" />
            </span>
          }
          title={cv?.cvName ?? 'Xem CV'}
        />
      </BlurFade>
      <div className="grid gap-5 lg:grid-cols-[21rem_minmax(0,1fr)] lg:items-start">
        <MetadataPanel
          canInvite={Boolean(view.url)}
          cv={cv}
          onInvite={() => setInviting(true)}
        />
        <div className="min-w-0">
          <PdfPreview
            className="h-[calc(100svh-14rem)] min-h-128 rounded-xl shadow-2xs"
            title="CV ứng viên"
            url={view.url}
            viewOnly
          />
        </div>
      </div>
      {inviting && <InviteDialog cv={cv ?? { cvId }} onClose={() => setInviting(false)} />}
    </div>
  )
}

function RecruiterCandidateCvPage() {
  const { cvId } = useParams()
  const { state } = useLocation()
  const cv = state?.cv?.cvId === cvId ? state.cv : null

  return (
    <CandidateCv
      backTo={`/recruiter/candidates${state?.from ?? ''}`}
      cv={cv}
      cvId={cvId}
      key={cvId}
    />
  )
}

export default RecruiterCandidateCvPage
