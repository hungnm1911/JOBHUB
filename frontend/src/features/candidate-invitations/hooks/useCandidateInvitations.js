import { useCallback, useEffect, useState } from 'react'

import { listOwnJobInvitationsApi } from '@/apis/job-invitation.api'
import { subscribeRealtimeEvent } from '@/socket/realtime-subscriptions'
import { REALTIME_EVENT, SOCKET_LIFECYCLE_EVENT } from '@/utils/constant'

function useCandidateInvitations() {
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [view, setView] = useState({
    key: null,
    invitations: [],
    error: null,
  })

  useEffect(() => {
    let active = true
    const key = String(loadAttempt)

    listOwnJobInvitationsApi().then(
      (response) => {
        if (!active) {
          return
        }
        setView({
          key,
          invitations: response.invitations ?? [],
          error: null,
        })
      },
      (error) => {
        if (active) {
          setView({
            key,
            invitations: [],
            error,
          })
        }
      },
    )

    return () => {
      active = false
    }
  }, [loadAttempt])

  const reload = useCallback(() => {
    setLoadAttempt((current) => current + 1)
  }, [])

  useEffect(() => {
    const offNotification = subscribeRealtimeEvent(REALTIME_EVENT.NOTIFICATION, (payload) => {
      if (payload?.notification?.jobInvitationId) reload()
    })
    const offConnect = subscribeRealtimeEvent(SOCKET_LIFECYCLE_EVENT.CONNECT, reload)
    return () => {
      offNotification()
      offConnect()
    }
  }, [reload])

  const replaceInvitation = useCallback((nextInvitation) => {
    setView((current) => ({
      ...current,
      invitations: current.invitations.map((item) =>
        item.id === nextInvitation.id ? nextInvitation : item,
      ),
    }))
  }, [])

  return {
    loading: view.key !== String(loadAttempt),
    invitations: view.invitations,
    error: view.error,
    reload,
    replaceInvitation,
  }
}

export default useCandidateInvitations
