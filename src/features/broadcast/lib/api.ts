import { apiFetch } from "@/lib/api"
import type { BroadcastResult } from "../types"

/** Qui reçoit l'annonce. `id`, fixé par l'appelant, reste le même pour un nouvel essai. */
interface BroadcastTarget {
  id: string
  friendIds: string[]
}

/**
 * Appels à l'API des annonces (`sse/src/broadcast`) : chaque ami reçoit
 * l'annonce dans sa conversation privée. Un nouvel essai avec le même `id`
 * ne la fait pas partir deux fois chez ceux qui l'ont déjà.
 */
export const broadcastApi = {
  /** Un vocal déjà envoyé (`uploadAttachment`). */
  sendVoice: (input: BroadcastTarget & { attachmentId: string }) =>
    apiFetch<BroadcastResult>("/broadcasts/voice", { method: "POST", body: input }),

  /** Un message écrit. */
  sendText: (input: BroadcastTarget & { content: string }) =>
    apiFetch<BroadcastResult>("/broadcasts/text", { method: "POST", body: input }),
}
