import type { ReactionEmoji } from "@/features/chat/lib/config"
import type { ChatUser } from "@/features/chat/types"
import type { GroupRole } from "@/features/social/types"

/** Contrat partagé avec le serveur (`sse/src/call/call.types.ts`). */

/** Ce qu'un participant partage : son micro (non coupé) et sa caméra. */
export interface CallMedia {
  audio: boolean
  video: boolean
}

/**
 * Place de chacun dans un appel de groupe : son rôle dans le groupe, hôte (le
 * simple membre qui a lancé l'appel), ou invité (extérieur).
 */
export type CallRole = GroupRole | "host" | "guest"

/** Ceux qui peuvent gérer un direct, du plus haut au plus bas. */
export type CallManagerRole = "owner" | "admin" | "host"

/** Participant au direct. `peerId` désigne sa connexion (un onglet). */
export interface CallParticipant extends CallMedia {
  peerId: string
  user: ChatUser
  /**
   * Qui peut couper son micro ou le retirer (`canModerateCall`). L'hôte n'a
   * la main qu'en l'absence du propriétaire et des administrateurs
   * (`callAuthority`). Entre amis : `member`.
   */
  role: CallRole
  /** Micro coupé par qui gère le direct (qui) : seuls eux, pas moins haut, le réactivent. */
  micLockedBy: ChatUser | null
  /** Date ISO 8601 d'arrivée dans le direct. */
  joinedAt: string
}

/** Appel éclair : sa durée, choisie avant de le lancer, et l'heure à laquelle il se terminera tout seul. */
export interface CallFlash {
  durationMs: number
  /** Date ISO 8601 de fin ; `null` tant que l'appel sonne (entre amis, le minuteur part de la réponse). */
  endsAt: string | null
}

/** Trace d'un direct terminé, déposée dans la conversation par le serveur. */
export interface CallSummary {
  /** Dates ISO 8601. */
  startedAt: string
  endedAt: string
  /** Groupe : durée du direct. Entre amis : temps de conversation depuis la réponse (0 sans réponse). */
  durationMs: number
  /** Tous ceux qui y sont passés, par ordre d'arrivée (le premier l'a lancé). */
  participants: ChatUser[]
  /** Au moins une caméra s'est allumée. */
  hadVideo: boolean
  /** Entre amis : l'appel a été refusé par celui qu'on appelait. */
  declined: boolean
  /** Appel éclair : sa durée prévue, et s'il est allé au bout du minuteur ; `null` sinon. */
  flash: { durationMs: number; ranOut: boolean } | null
}

/** Message WebRTC échangé entre deux participants, via le serveur. */
export interface SignalData {
  description?: RTCSessionDescriptionInit
  /** `null` : plus aucun candidat à venir. */
  candidate?: RTCIceCandidateInit | null
}

export interface CallSignal {
  peerId: string
  data: SignalData
}

/**
 * Tour de parole d'un direct de groupe : une seule personne parle à la fois,
 * les autres attendent leur tour dans l'ordre de leurs demandes
 * (identifiants d'utilisateurs).
 */
export interface CallFloor {
  /** Le propriétaire ou l'administrateur qui l'a activé. */
  enabledBy: ChatUser
  /** Celui qui a la parole ; `null` : elle est libre. */
  speakerId: string | null
  /** Ceux qui l'ont demandée, du premier au dernier. */
  queue: string[]
}

/** Qui, parmi le propriétaire et les administrateurs, a agi sur vous pendant l'appel. */
export interface CallModeration {
  by: ChatUser
}

export interface CallReaction {
  peerId: string
  emoji: ReactionEmoji
}

/** Réponse à « faire sonner des membres » : ceux chez qui ça sonne vraiment. */
export type CallRingAck = { ok: true; rungIds: string[] } | { ok: false; error: string }

export type CallJoinAck =
  | {
      ok: true
      /** Ceux qui étaient déjà là : à qui se connecter. */
      participants: CallParticipant[]
      /**
       * Vous entrez micro coupé : le direct compte déjà du monde
       * (`MUTED_ARRIVAL_FROM`). Libre à vous de l'ouvrir pour parler.
       */
      mutedOnArrival: boolean
    }
  | { ok: false; error: string }
