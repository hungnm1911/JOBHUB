import { FileText, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'

import { ErrorState } from '@/components/common/ListStates'
import { Button } from '@/components/ui/button'

import PdfPreview from './PdfPreview'

function InvitedCvPreviewDialog({ loadPdf, title, subtitle, onClose }) {
  const headingId = useId()
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState({ url: null, error: null })

  useEffect(() => {
    let active = true
    let objectUrl = null

    loadPdf().then(
      (response) => {
        if (!active) return
        objectUrl = URL.createObjectURL(response.data)
        setView({ url: objectUrl, error: null })
      },
      (error) => {
        if (active) setView({ url: null, error })
      },
    )

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [loadPdf, attempt])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-hero/55 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        aria-labelledby={headingId}
        aria-modal="true"
        className="flex h-[min(56rem,92svh)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border bg-card shadow-xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="flex items-start justify-between gap-3 border-b bg-card px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-violet-200/80 bg-violet-50 text-violet-700">
              <FileText aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-foreground" id={headingId}>
                {title || 'Bản chụp CV đã gửi lời mời'}
              </h2>
              {subtitle ? (
                <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
          </div>
          <Button
            aria-label="Đóng xem trước CV"
            className="size-8 shrink-0"
            onClick={onClose}
            size="icon"
            type="button"
            variant="ghost"
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 bg-secondary/30 p-3 sm:p-4">
          {view.error ? (
            <div className="flex h-full items-center justify-center rounded-xl border bg-card">
              <ErrorState
                error={view.error}
                onRetry={() => {
                  setView({ url: null, error: null })
                  setAttempt((value) => value + 1)
                }}
              />
            </div>
          ) : (
            <PdfPreview
              className="h-full min-h-80 rounded-xl"
              title={title || 'CV đã mời'}
              url={view.url}
              viewOnly
            />
          )}
        </div>
      </div>
    </div>
  )
}

export default InvitedCvPreviewDialog
