import { LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'

import { previewOwnJobInvitationCvApi } from '@/apis/job-invitation.api'
import { Button } from '@/components/ui/button'
import ProfileModal from '@/features/candidate-profile/components/ProfileModal'

function InvitedCvPreviewModal({ invitationId, title, onClose }) {
  const [state, setState] = useState({
    loading: true,
    error: null,
    objectUrl: null,
  })

  useEffect(() => {
    let active = true
    let objectUrl = null

    previewOwnJobInvitationCvApi(invitationId).then(
      (response) => {
        if (!active) return
        objectUrl = URL.createObjectURL(response.data)
        setState({ loading: false, error: null, objectUrl })
      },
      (error) => {
        if (active) {
          setState({
            loading: false,
            error: error.message || 'Không xem trước được bản chụp CV của lời mời.',
            objectUrl: null,
          })
        }
      },
    )

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [invitationId])

  return (
    <ProfileModal
      description={title}
      footer={
        <Button onClick={onClose} type="button" variant="outline">
          Đóng
        </Button>
      }
      onClose={onClose}
      panelClassName="h-[min(56rem,94svh)] max-h-[min(56rem,94svh)] max-w-6xl"
      title="Xem bản chụp CV được mời"
    >
      {state.loading ? (
        <div className="flex min-h-[min(40rem,70svh)] flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-primary" />
          Đang tải bản chụp CV…
        </div>
      ) : null}

      {state.error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {state.error}
        </div>
      ) : null}

      {state.objectUrl ? (
        <iframe
          className="h-[min(42rem,72svh)] min-h-[32rem] w-full rounded-lg border bg-secondary/30"
          src={state.objectUrl}
          title={`Xem trước ${title}`}
        />
      ) : null}
    </ProfileModal>
  )
}

export default InvitedCvPreviewModal
