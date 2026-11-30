"use client"

import { useState } from "react"
import type { GroupSummary } from "../types"

export type InvitationResponse = "accept" | "decline"

export interface InvitationResponders {
  /** Rejoint le groupe ; renvoie le groupe rejoint, `undefined` en cas d'échec. */
  onAccept: (invitationId: string) => Promise<GroupSummary | undefined>
  onDecline: (invitationId: string) => Promise<void>
}

/**
 * Répondre à une invitation de groupe, une réponse à la fois : `pending` dit
 * laquelle est en cours (bouton en attente, l'autre désactivé).
 */
export function useInvitationResponse(invitationId: string, { onAccept, onDecline }: InvitationResponders) {
  const [pending, setPending] = useState<InvitationResponse | null>(null)

  async function respond<T>(response: InvitationResponse, action: () => Promise<T>): Promise<T | undefined> {
    if (pending) return undefined
    setPending(response)
    try {
      return await action()
    } finally {
      setPending(null)
    }
  }

  return {
    pending,
    accept: () => respond("accept", () => onAccept(invitationId)),
    decline: () => respond("decline", () => onDecline(invitationId)),
  }
}
