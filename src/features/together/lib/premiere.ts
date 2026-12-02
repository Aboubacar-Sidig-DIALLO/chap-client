import type { Attachment, ChatMessage } from "@/features/chat/types"

/**
 * Vocal « à écouter ensemble » : envoyé scellé, il ne s'écoute qu'une fois
 * lancé par son auteur, au même instant pour tous ceux qui sont là. Mêmes
 * règles que le serveur (`sse/src/chat/conversation-store.ts`).
 */

/** Ce qu'un vocal scellé montre de lui avant son lancement : sa durée et sa forme d'onde. */
export function premiereOf(attachments: Attachment[]): Pick<ChatMessage, "premiere"> {
  const voice = attachments.find((attachment) => attachment.voice)?.voice
  return voice ? { premiere: { durationMs: voice.durationMs, waveform: voice.waveform } } : {}
}
