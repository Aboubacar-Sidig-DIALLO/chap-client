import type { ReactionEmoji } from "@/features/chat/lib/config"
import type { ChatUser } from "@/features/chat/types"

/**
 * Une écoute ensemble, telle que l'annonce le serveur. `startsAt` est en heure
 * du serveur : on la convertit avec l'écart d'horloge mesuré (`clock.ts`).
 */
export interface TogetherListening {
  id: string
  messageId: string
  /** Qui l'a lancée : lui, ou un modérateur, peut l'arrêter pour tous. */
  by: ChatUser
  /** Instant du premier son (ms, heure du serveur). */
  startsAt: number
  durationMs: number
  /**
   * Écart figé `now - startsAt` pendant une pause (peut être négatif pendant
   * le décompte) ; `null` : lecture en cours.
   */
  pausedElapsedMs: number | null
}

/** Une réaction qui s'envole à l'écran, le temps de son animation. */
export interface FlyingReaction {
  /** Identifiant local, pour l'animation (une même personne peut envoyer deux fois le même emoji). */
  key: string
  user: ChatUser
  emoji: ReactionEmoji
  isOwn: boolean
}

export interface TogetherSnapshot {
  /** L'écoute en cours dans la conversation ; `null` : aucune. */
  listening: TogetherListening | null
  /** On l'écoute (faux si l'on a choisi de la quitter, ou pendant un appel). */
  isJoined: boolean
  /** Écart entre l'horloge du serveur et la nôtre (ms) : heure serveur = `Date.now() + offsetMs`. */
  offsetMs: number
  reactions: FlyingReaction[]
  /** Un mot bref (lancement refusé, écoute arrêtée), affiché quelques secondes. */
  notice: string | null
}
