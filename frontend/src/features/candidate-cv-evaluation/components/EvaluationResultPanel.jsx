import {
  CircleAlert,
  CircleCheck,
  FileSearch,
  Lightbulb,
  LoaderCircle,
  RotateCw,
} from 'lucide-react'
import { useEffect, useRef } from 'react'

import CenteredState from '@/components/common/CenteredState'
import { AnimatedCircularProgressBar } from '@/components/ui/animated-circular-progress-bar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import {
  cvSectionLabel,
  fieldReviewLabel,
  formatMatchScore,
  scoreTone,
  toCvEvaluationErrorMessage,
} from '../utils'

function ScoreBadge({ score }) {
  const tone = scoreTone(score)
  const numericScore = typeof score === 'number' && Number.isFinite(score) ? score : null
  const primaryColor =
    tone === 'high'
      ? 'oklch(0.62 0.17 151)'
      : tone === 'mid'
        ? 'var(--warning)'
        : tone === 'low'
          ? 'var(--destructive)'
          : 'var(--primary)'

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border px-4 py-3 text-center',
        tone === 'high' && 'border-emerald-500/25 bg-emerald-500/10',
        tone === 'mid' && 'border-amber-500/25 bg-amber-500/10',
        tone === 'low' && 'border-destructive/25 bg-destructive/10',
        tone === 'muted' && 'bg-muted/60',
      )}
    >
      <p className="text-xs text-muted-foreground">Điểm phù hợp</p>
      {numericScore != null ? (
        <AnimatedCircularProgressBar
          className="mt-2 size-24 text-lg font-bold"
          gaugePrimaryColor={primaryColor}
          gaugeSecondaryColor="var(--secondary)"
          max={100}
          min={0}
          value={numericScore}
        />
      ) : (
        <p className="mt-1 text-3xl font-bold tracking-tight">{formatMatchScore(score)}</p>
      )}
    </div>
  )
}

function EvaluationResultPanel({
  status,
  result,
  error,
  selectedJob,
  selectedCv,
  evaluating,
  onEvaluate,
  onRetry,
}) {
  const resultsRef = useRef(null)

  useEffect(() => {
    if (status !== 'success' || !resultsRef.current) {
      return
    }
    resultsRef.current.scrollTo({ top: 0, behavior: 'smooth' })
  }, [status, result])

  if (!selectedJob) {
    return (
      <div className="flex h-full min-h-0 flex-1 items-center justify-center p-6">
        <CenteredState
          description="Chọn một việc làm ở danh sách bên trái để so sánh với CV của bạn."
          icon={FileSearch}
          title="Chọn việc để đánh giá"
          tone="bg-secondary text-muted-foreground"
        />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b bg-card px-4 py-3 sm:px-5">
        <p className="text-xs font-semibold tracking-wide text-primary uppercase">
          So sánh CV · Việc làm
        </p>
        <h2 className="mt-1 text-base font-semibold tracking-tight sm:text-lg">
          {selectedJob.title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {[selectedJob.company?.name, selectedCv?.name].filter(Boolean).join(' · ') ||
            'Chưa chọn CV'}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button disabled={!selectedCv || evaluating} onClick={onEvaluate} type="button">
            {evaluating ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <FileSearch aria-hidden="true" className="size-4" />
            )}
            {evaluating ? 'Đang đánh giá…' : 'Đánh giá CV với việc này'}
          </Button>
          {status === 'error' ? (
            <Button onClick={onRetry} type="button" variant="outline">
              <RotateCw aria-hidden="true" className="size-4" />
              Thử lại
            </Button>
          ) : null}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5" ref={resultsRef}>
        {evaluating ? (
          <CenteredState
            description="Hệ thống đang phân tích CV theo yêu cầu của việc làm. Có thể mất vài chục giây."
            icon={LoaderCircle}
            spinning
            title="Đang đánh giá CV…"
            tone="bg-primary/10 text-primary"
          />
        ) : null}

        {!evaluating && status === 'error' ? (
          <CenteredState
            action={
              <Button onClick={onRetry} variant="outline">
                <RotateCw aria-hidden="true" className="size-4" />
                Thử lại
              </Button>
            }
            description={toCvEvaluationErrorMessage(error)}
            icon={CircleAlert}
            title="Đánh giá thất bại"
            tone="bg-secondary text-muted-foreground"
          />
        ) : null}

        {!evaluating && status === 'idle' ? (
          <div className="rounded-2xl border bg-muted/30 px-4 py-8 text-center">
            <FileSearch aria-hidden="true" className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Sẵn sàng so sánh</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Nhấn &quot;Đánh giá CV với việc này&quot; để xem điểm phù hợp và gợi ý cải thiện.
            </p>
          </div>
        ) : null}

        {!evaluating && status === 'success' && result ? (
          <>
            <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <ScoreBadge score={result.matchScore} />
              {result.overallSummary ? (
                <section className="rounded-2xl border bg-card p-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <CircleCheck aria-hidden="true" className="size-4 text-primary" />
                    Tóm tắt
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {result.overallSummary}
                  </p>
                </section>
              ) : (
                <div className="rounded-2xl border bg-muted/30 p-4 text-sm text-muted-foreground">
                  Không có tóm tắt từ kết quả đánh giá.
                </div>
              )}
            </div>

            {result.cvImprovements.length > 0 ? (
              <section className="rounded-2xl border border-primary/25 bg-primary/[0.06] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold tracking-tight">
                    <Lightbulb aria-hidden="true" className="size-4 text-primary" />
                    Gợi ý cải thiện CV
                  </h3>
                  <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-bold text-primary tabular-nums">
                    {result.cvImprovements.length} mục
                  </span>
                </div>
                <ul className="mt-3.5 space-y-3.5">
                  {result.cvImprovements.map((item, index) => (
                    <li
                      className="rounded-xl border border-border border-l-4 border-l-primary bg-card p-4 shadow-xs"
                      key={`${item.section}-${index}`}
                    >
                      <div className="flex flex-wrap items-center gap-2 border-b border-border/70 pb-2.5">
                        <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground tabular-nums">
                          {index + 1}
                        </span>
                        <span className="rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-xs font-bold tracking-wide text-primary uppercase">
                          {cvSectionLabel(item.section)}
                        </span>
                      </div>
                      {item.comment ? (
                        <p className="mt-2.5 text-sm leading-relaxed font-medium text-foreground">
                          {item.comment}
                        </p>
                      ) : null}
                      {item.suggestion ? (
                        <div className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-50/80 px-3 py-2 text-xs leading-relaxed text-amber-950">
                          <span className="font-bold">Hướng cải thiện: </span>
                          {item.suggestion}
                        </div>
                      ) : null}
                      {item.rewrite ? (
                        <div className="mt-2.5 rounded-lg border border-primary/30 bg-primary/[0.07] px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
                          <span className="mb-1 block text-[11px] font-bold tracking-wide text-primary uppercase">
                            Gợi ý diễn đạt
                          </span>
                          {item.rewrite}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {result.fieldReviews.length > 0 ? (
              <section className="rounded-2xl border bg-muted/45 p-4">
                <h3 className="text-sm font-bold tracking-tight">Điểm theo tiêu chí</h3>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {result.fieldReviews.map((item) => {
                    const tone = scoreTone(item.score)
                    return (
                      <li
                        className={cn(
                          'rounded-xl border border-l-4 bg-card p-3.5 shadow-xs',
                          tone === 'high' && 'border-l-emerald-500',
                          tone === 'mid' && 'border-l-amber-500',
                          tone === 'low' && 'border-l-rose-500',
                          tone === 'muted' && 'border-l-slate-400',
                        )}
                        key={item.criterion}
                      >
                        <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-2">
                          <p className="text-sm font-semibold">
                            {fieldReviewLabel(item.criterion)}
                          </p>
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums',
                              tone === 'high' && 'bg-emerald-100 text-emerald-900',
                              tone === 'mid' && 'bg-amber-100 text-amber-900',
                              tone === 'low' && 'bg-rose-100 text-rose-900',
                              tone === 'muted' && 'bg-secondary text-foreground',
                            )}
                          >
                            {formatMatchScore(item.score)}
                          </span>
                        </div>
                        {item.review ? (
                          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                            {item.review}
                          </p>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  )
}

export default EvaluationResultPanel
