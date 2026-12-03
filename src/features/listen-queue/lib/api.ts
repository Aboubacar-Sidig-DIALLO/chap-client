import type { ConversationRef } from "@/features/chat/types"
import { apiFetch } from "@/lib/api"
import type { UnheardVoice } from "../types"

/** Appels à l'API de la file d'écoute (`sse/src/chat/listen-queue`). */
export const listenQueueApi = {
  /** Vos vocaux en attente, de toutes vos conversations, dans l'ordre d'écoute. */
  getUnheard: () => apiFetch<UnheardVoice[]>("/conversations/unheard-voices"),

  /**
   * Où en est l'écoute d'un vocal ; `percent: 100` le marque écouté (et vu).
   * `keepalive` : le signal part même si l'on quitte la page à l'instant.
   */
  reportListen: (conversation: ConversationRef, messageId: string, percent: number) =>
    apiFetch<void>("/conversations/voice-listens", {
      method: "POST",
      body: { conversation, messageId, percent },
      keepalive: true,
    }),
}
