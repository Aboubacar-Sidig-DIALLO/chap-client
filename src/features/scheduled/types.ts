import type { Attachment, ReplyRef } from "@/features/chat/types"

/**
 * Un de vos messages programmés, tel que le serveur le garde (en mémoire
 * seulement) jusqu'à son heure. Vous seul le voyez d'ici là.
 */
export interface ScheduledMessage {
  id: string
  content: string
  attachments: Attachment[]
  viewOnce: boolean
  /** Vocal marqué important. */
  important: boolean
  replyTo?: ReplyRef
  /** Dates ISO 8601. */
  scheduledAt: string
  createdAt: string
}

/** Demande d'envoi programmé. */
export interface SchedulePayload {
  id: string
  content: string
  attachmentIds: string[]
  viewOnce: boolean
  /** Vocal marqué important. */
  important: boolean
  replyTo?: ReplyRef
  /** Ids des membres mentionnés (« @Nom »), revérifiés au départ. */
  mentions?: string[]
  /** Date ISO 8601. */
  scheduledAt: string
}

export type ScheduleAck = { ok: true; scheduled: ScheduledMessage } | { ok: false; error: string }

/** Un message programmé n'a pas pu partir à son heure, et pourquoi. */
export interface ScheduledFailure {
  id: string
  error: string
}
