import type { Socket } from "socket.io-client"
import type { ReactionEmoji } from "@/features/chat/lib/config"
import type { MessageActionAck } from "@/features/chat/lib/socket"
import type {
  CallFlash,
  CallFloor,
  CallJoinAck,
  CallMedia,
  CallModeration,
  CallParticipant,
  CallReaction,
  CallRingAck,
  CallSignal,
} from "../types"

/**
 * Événements de l'appel, communs à la connexion du chat (membres) et à celle
 * des invités d'un appel de groupe — à garder synchronisés avec le serveur
 * (`sse/src/call/call.types.ts`).
 */
export interface CallServerEvents {
  /** Participants de l'appel, à la connexion puis à chaque changement (diffusé à tous). */
  "call:participants": (participants: CallParticipant[]) => void
  /** L'appel a pris fin pour vous (entre amis : l'autre a raccroché ; groupe : plus aucun membre). */
  "call:ended": () => void
  /** Message WebRTC d'un autre participant (`peerId` : l'expéditeur). */
  "call:signal": (signal: CallSignal) => void
  /** Réaction envoyée pendant l'appel. */
  "call:reaction": (reaction: CallReaction) => void
  /** `by` a coupé votre micro : seuls le propriétaire ou un administrateur pourront le réactiver. */
  "call:muted": (event: CallModeration) => void
  /** `by` a réactivé votre micro : il se rouvre, et redevient le vôtre. */
  "call:unmuted": (event: CallModeration) => void
  /**
   * `by` vous a retiré de l'appel : vous n'y revenez pas de vous-même tant
   * qu'il dure. Reçu par chacun de vos onglets ouverts sur la conversation.
   */
  "call:removed": (event: CallModeration) => void
  /** `by` vous a rajouté au direct dont vous aviez été retiré : vous pouvez le rejoindre. */
  "call:readmitted": (event: CallModeration) => void
  /** Le tour de parole (qui parle, qui attend) ; `null` : chacun parle librement. */
  "call:floor": (floor: CallFloor | null) => void
  /** `by` (propriétaire ou administrateur) vous a retiré la parole : elle passe à un autre. */
  "call:floor-revoked": (event: CallModeration) => void
  /** L'appel éclair en cours (durée, heure de fin) ; `null` : appel ordinaire, ou aucun. */
  "call:flash": (flash: CallFlash | null) => void
}

/** Entrer dans l'appel ; `flashMinutes` (de 1 à 60) : qui le lance en fait un appel éclair. */
export interface CallJoinRequest extends CallMedia {
  flashMinutes?: number
}

export interface CallClientEvents {
  /** Rejoint l'appel ; la réponse liste les participants à qui se connecter. */
  "call:join": (request: CallJoinRequest, ack: (response: CallJoinAck) => void) => void
  /** Quitte l'appel ; entre amis, raccroche (l'appel prend fin pour les deux). */
  "call:leave": () => void
  /** Refuse l'appel d'un ami qui sonne (sans effet pour un invité). */
  "call:decline": () => void
  /** Micro coupé ou rétabli, caméra allumée ou éteinte. */
  "call:media": (media: CallMedia) => void
  /** Message WebRTC pour un autre participant (`peerId` : le destinataire). */
  "call:signal": (signal: CallSignal) => void
  "call:react": (emoji: ReactionEmoji) => void
  /**
   * Gestion d'un direct de groupe (propriétaire et administrateurs, droits
   * revérifiés par le serveur) : couper (et bloquer) ou réactiver un micro,
   * tous les micros, ou retirer quelqu'un.
   */
  "call:mute": (peerId: string, ack: (response: MessageActionAck) => void) => void
  "call:unmute": (peerId: string, ack: (response: MessageActionAck) => void) => void
  "call:mute-all": (ack: (response: MessageActionAck) => void) => void
  "call:unmute-all": (ack: (response: MessageActionAck) => void) => void
  "call:remove": (peerId: string, ack: (response: MessageActionAck) => void) => void
  /** Fait sonner ces membres du groupe pour le direct en cours ; ils le rejoignent d'un geste. */
  "call:ring": (userIds: string[], ack: (response: CallRingAck) => void) => void
  /** Tour de parole : l'activer ou le désactiver (propriétaire et administrateurs). */
  "call:floor-mode": (enabled: boolean, ack: (response: MessageActionAck) => void) => void
  /** Demander la parole, retirer sa demande, rendre la parole (chacun, invités compris). */
  "call:floor-request": (ack: (response: MessageActionAck) => void) => void
  "call:floor-cancel": (ack: (response: MessageActionAck) => void) => void
  "call:floor-release": (ack: (response: MessageActionAck) => void) => void
  /** Donner la parole à quelqu'un, ou la retirer à l'orateur (propriétaire et administrateurs). */
  "call:floor-give": (peerId: string, ack: (response: MessageActionAck) => void) => void
  "call:floor-revoke": (ack: (response: MessageActionAck) => void) => void
}

/** Une connexion qui porte un appel : celle du chat, ou celle d'un invité. */
export type CallSocket = Socket<CallServerEvents, CallClientEvents>
