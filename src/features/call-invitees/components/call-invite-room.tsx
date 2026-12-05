"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import { CallProvider, useCall } from "@/features/call/components/call-provider"
import { CallStage } from "@/features/call/components/call-stage"
import { listen } from "@/features/chat/lib/socket"
import { authClient } from "@/lib/auth-client"
import { createCallInviteeSocket } from "../lib/api"
import { CALL_ENDED_ERROR } from "../lib/config"
import type { CallInvitePreview } from "../types"

export type CallInviteOutcome =
  | { reason: "ended" }
  | { reason: "removed" }
  | { reason: "left"; error: string | null }

interface CallInviteRoomProps {
  token: string
  preview: CallInvitePreview
  onOutcome: (outcome: CallInviteOutcome) => void
}

/**
 * L'appel vu par un ami invité : connexion dédiée (session + jeton), même
 * scène que les interlocuteurs — sans accès à leur conversation privée.
 */
export function CallInviteRoom({ token, preview, onOutcome }: CallInviteRoomProps) {
  const { data: session } = authClient.useSession()
  const [socket] = useState(() => createCallInviteeSocket(token))
  const outcomeRef = useRef<CallInviteOutcome | null>(null)
  const userId = session?.user.id

  function settle(outcome: CallInviteOutcome) {
    if (outcomeRef.current && outcomeRef.current.reason !== "left") return
    outcomeRef.current = outcome
    onOutcome(outcome)
  }
  const report = useEffectEvent(settle)

  useEffect(() => {
    const unlisten = listen(socket, {
      "call:ended": () => report({ reason: "ended" }),
      "call:removed": () => report({ reason: "removed" }),
      connect_error: (error) => {
        if (error.message === CALL_ENDED_ERROR) report({ reason: "ended" })
      },
    })
    socket.connect()
    return () => {
      unlisten()
      socket.disconnect()
    }
  }, [socket])

  if (!userId) return null

  return (
    <CallProvider
      socket={socket}
      callKey={`call-invite:${token}`}
      isDirect={false}
      title={preview.title}
      currentUserId={userId}
      isGuest
      canInviteToCall={preview.isHost}
    >
      <main className="relative h-dvh overflow-hidden bg-background">
        <JoinOnArrival onLeft={(error) => settle({ reason: "left", error })} />
        <CallStage />
      </main>
    </CallProvider>
  )
}

function JoinOnArrival({ onLeft }: { onLeft: (error: string | null) => void }) {
  const { call, join } = useCall()
  const hasJoinedRef = useRef(false)
  const joinOnce = useEffectEvent(() => {
    if (hasJoinedRef.current) return
    hasJoinedRef.current = true
    join()
  })
  useEffect(() => joinOnce(), [])

  const [wasActive, setWasActive] = useState(false)
  const isActive = call.status !== "idle"
  const reportLeft = useEffectEvent(() => onLeft(call.error))
  if (isActive && !wasActive) setWasActive(true)
  const hasLeft = wasActive && !isActive
  useEffect(() => {
    if (hasLeft) reportLeft()
  }, [hasLeft])

  return null
}
