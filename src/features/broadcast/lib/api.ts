import { apiFetch } from "@/lib/api"
import type { VoiceBroadcastResult } from "../types"

/** Appels à l'API des envois à plusieurs (`sse/src/broadcast`). */
export const broadcastApi = {
  /**
   * Un vocal déjà envoyé (`uploadAttachment`) part chez chacun de ces amis,
   * dans sa conversation privée. `id`, fixé par l'appelant, reste le même
   * pour un nouvel essai : ceux qui l'ont déjà reçu ne le reçoivent pas deux fois.
   */
  sendVoice: (input: { id: string; attachmentId: string; friendIds: string[] }) =>
    apiFetch<VoiceBroadcastResult>("/broadcasts/voice", { method: "POST", body: input }),
}
