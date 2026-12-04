import type { ReactionEmoji } from "@/features/chat/lib/config"
import type { ChatUser } from "@/features/chat/types"
import type { TogetherListening } from "../types"

/** Réponse à un lancement ; refusé, la raison est prête à afficher. */
export type TogetherStartAck = { ok: true; session: TogetherListening } | { ok: false; error: string }

/**
 * Écouter ensemble — à garder synchronisé avec le serveur
 * (`sse/src/talkie/together/together.types.ts`). Partage la connexion du chat.
 */
export interface TogetherServerEvents {
  /** Un vocal démarre pour tous à `startsAt` (heure du serveur) ; aussi à l'arrivée en cours de route. */
  "together:started": (event: TogetherListening) => void
  /** Pause, reprise ou déplacement : la nouvelle horloge partagée, la même pour tous. */
  "together:updated": (event: TogetherListening) => void
  /** Une réaction en direct d'un autre participant ; `atMs` : où en était le vocal. */
  "together:reaction": (event: { id: string; user: ChatUser; emoji: ReactionEmoji; atMs: number }) => void
  /** Écoute finie (`finished`), ou annulée par son émetteur, vocal retiré (`cancelled`). */
  "together:ended": (event: { id: string; reason: "finished" | "cancelled" }) => void
}

export interface TogetherClientEvents {
  /** L'heure du serveur (ms), pour mesurer l'écart avec la nôtre. */
  "time:sync": (ack: (serverNow: number) => void) => void
  /** Lance l'écoute ensemble ; un vocal scellé (le sien seulement) est libéré pour tous à l'instant du départ. */
  "together:start": (payload: { messageId: string }, ack: (response: TogetherStartAck) => void) => void
  /** Libère son vocal scellé sans écoute ensemble : chacun l'écoutera quand il voudra. */
  "together:release": (
    payload: { messageId: string },
    ack: (response: { ok: true } | { ok: false; error: string }) => void
  ) => void
  "together:react": (payload: { emoji: ReactionEmoji }) => void
  /** Annule l'écoute pour tous et retire le vocal (son émetteur seul ; le serveur vérifie). */
  "together:cancel": (ack: (response: { ok: true } | { ok: false; error: string }) => void) => void
  /** Met en pause ou reprend pour tous. */
  "together:toggle-pause": () => void
  /** Place le vocal à `atMs` pour tous (revenir en arrière, sauter) ; la pause est conservée. */
  "together:seek": (payload: { atMs: number }) => void
}
