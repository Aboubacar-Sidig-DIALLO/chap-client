import type { MessageActionAck } from "@/features/chat/lib/socket"
import type { ScheduleAck, ScheduledFailure, ScheduledMessage, SchedulePayload } from "../types"

/**
 * Envoi programmé, sur la connexion de la conversation — à garder
 * synchronisé avec le serveur (`src/chat/chat.types.ts`, `src/scheduled/`).
 */
export interface ScheduledServerEvents {
  /** Vos messages programmés ici, à la connexion puis à chaque changement. */
  "scheduled:list": (messages: ScheduledMessage[]) => void
  /** Un de vos messages programmés n'a pas pu partir à son heure. */
  "scheduled:failed": (failure: ScheduledFailure) => void
}

export interface ScheduledClientEvents {
  "message:schedule": (payload: SchedulePayload, ack: (response: ScheduleAck) => void) => void
  "scheduled:cancel": (id: string, ack: (response: MessageActionAck) => void) => void
  /** Plus d'attente : le message part tout de suite. */
  "scheduled:send-now": (id: string, ack: (response: MessageActionAck) => void) => void
}
