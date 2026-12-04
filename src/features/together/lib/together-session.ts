import { listen, type ChatSocket } from "@/features/chat/lib/socket"
import type { ReactionEmoji } from "@/features/chat/lib/config"
import type { ChatUser } from "@/features/chat/types"
import type { FlyingReaction, TogetherSnapshot } from "../types"
import { measureClockOffset } from "./clock"
import { MAX_FLYING_REACTIONS, NOTICE_MS, REACTION_FLIGHT_MS, SERVER_TIMEOUT_MS } from "./config"

const INITIAL_SNAPSHOT: TogetherSnapshot = {
  listening: null,
  isJoined: false,
  offsetMs: 0,
  reactions: [],
  notice: null,
}

/** Le serveur n'a pas répondu au lancement. */
const NO_ANSWER = "La connexion a échoué. Réessayez."

/**
 * L'écoute ensemble d'une conversation, indépendante de React : le protocole
 * (lancer, rejoindre, réagir, piloter, annuler), l'écart d'horloge avec le serveur et
 * les réactions qui s'envolent. La lecture synchronisée du vocal, elle, se
 * fait dans la scène (`useSyncedAudio`).
 */
export class TogetherSession {
  private snapshot: TogetherSnapshot = INITIAL_SNAPSHOT
  private readonly listeners = new Set<() => void>()
  private readonly socket: ChatSocket
  private readonly currentUser: ChatUser
  private reactionCount = 0
  private noticeTimer: ReturnType<typeof setTimeout> | undefined
  /** Retrait de chaque réaction à la fin de son envol. */
  private readonly flightTimers = new Set<ReturnType<typeof setTimeout>>()

  constructor(socket: ChatSocket, currentUser: ChatUser) {
    this.socket = socket
    this.currentUser = currentUser
  }

  // ── Lecture par React (`useSyncExternalStore`) ──────────────────────────

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = () => this.snapshot

  getServerSnapshot = () => INITIAL_SNAPSHOT

  /** Écoute la connexion ; renvoie de quoi tout arrêter. */
  attach = () => {
    // L'écart d'horloge se mesure à chaque (re)connexion : le réseau a pu changer.
    const measure = () => {
      void measureClockOffset(this.socket).then((offsetMs) => {
        if (offsetMs !== null) this.update({ offsetMs })
      })
    }
    if (this.socket.connected) measure()

    const unlisten = listen(this.socket, {
      connect: measure,
      // Connexion perdue : l'écoute en cours est annoncée de nouveau au retour (arrivée en cours de route).
      disconnect: () => this.update({ listening: null }),
      "together:started": (listening) => {
        if (this.snapshot.listening?.id === listening.id) return
        this.update({ listening, isJoined: true, reactions: [] })
      },
      "together:updated": (listening) => {
        if (this.snapshot.listening?.id !== listening.id) return
        this.update({ listening })
      },
      "together:reaction": ({ id, user, emoji }) => {
        if (this.snapshot.listening?.id === id && this.snapshot.isJoined) this.fly(user, emoji)
      },
      "together:ended": ({ id, reason }) => {
        const { listening } = this.snapshot
        if (listening?.id !== id) return
        this.update({ listening: null, isJoined: false })
        if (reason === "cancelled" && listening.by.id !== this.currentUser.id) {
          this.notify(`${listening.by.name} a annulé l'écoute`)
        }
      },
    })

    return () => {
      unlisten()
      clearTimeout(this.noticeTimer)
      this.flightTimers.forEach(clearTimeout)
      this.flightTimers.clear()
    }
  }

  // ── Actions ─────────────────────────────────────────────────────────────

  /**
   * Lance pour tous son vocal scellé `messageId` — une seule fois : il est
   * libéré, puis devient un vocal ordinaire. Acceptée, l'écoute arrive à tous
   * (soi compris) par `together:started` ; refusée, la raison s'affiche.
   */
  start = (messageId: string) => {
    this.socket.timeout(SERVER_TIMEOUT_MS).emit("together:start", { messageId }, (error, response) => {
      if (error) return this.notify(NO_ANSWER)
      if (!response.ok) return this.notify(response.error)
      // Au cas où l'annonce serait passée avant la réponse (ou perdue).
      if (this.snapshot.listening?.id !== response.session.id) {
        this.update({ listening: response.session, isJoined: true, reactions: [] })
      }
    })
  }

  /** Libère son vocal scellé sans écoute ensemble (personne n'est là, ou on ne veut plus attendre). */
  release = (messageId: string) => {
    this.socket.timeout(SERVER_TIMEOUT_MS).emit("together:release", { messageId }, (error, response) => {
      if (error) this.notify(NO_ANSWER)
      else if (!response.ok) this.notify(response.error)
    })
  }

  /** Réagit en direct : l'emoji s'envole aussitôt chez soi, puis chez les autres. */
  react = (emoji: ReactionEmoji) => {
    if (!this.snapshot.listening) return
    this.fly(this.currentUser, emoji)
    this.socket.emit("together:react", { emoji })
  }

  /**
   * Annule l'écoute pour tous et retire son vocal de la conversation (le
   * serveur vérifie qu'on en est l'émetteur). La fin arrive à tous par
   * `together:ended`, le retrait par `message:unsent`.
   */
  cancel = () => {
    this.socket.timeout(SERVER_TIMEOUT_MS).emit("together:cancel", (error, response) => {
      if (error) this.notify(NO_ANSWER)
      else if (!response.ok) this.notify(response.error)
    })
  }

  /** Met en pause ou reprend pour tous (horloge partagée). */
  togglePause = () => this.socket.emit("together:toggle-pause")

  /** Place le vocal à `atMs` pour tous (le serveur borne et vérifie les droits). */
  seek = (atMs: number) => this.socket.emit("together:seek", { atMs: Math.round(atMs) })

  /** Quitte l'écoute chez soi seulement ; elle continue pour les autres. */
  leave = () => this.update({ isJoined: false })

  /** Revient dans l'écoute en cours, à l'endroit où en sont les autres. */
  join = () => {
    if (this.snapshot.listening) this.update({ isJoined: true })
  }

  // ── Interne ─────────────────────────────────────────────────────────────

  private fly(user: ChatUser, emoji: ReactionEmoji) {
    const reaction: FlyingReaction = {
      key: `${++this.reactionCount}`,
      user,
      emoji,
      isOwn: user.id === this.currentUser.id,
    }
    this.update({ reactions: [...this.snapshot.reactions, reaction].slice(-MAX_FLYING_REACTIONS) })

    const timer = setTimeout(() => {
      this.flightTimers.delete(timer)
      this.update({ reactions: this.snapshot.reactions.filter((item) => item !== reaction) })
    }, REACTION_FLIGHT_MS)
    this.flightTimers.add(timer)
  }

  private notify(notice: string) {
    clearTimeout(this.noticeTimer)
    this.update({ notice })
    this.noticeTimer = setTimeout(() => this.update({ notice: null }), NOTICE_MS)
  }

  private update(changes: Partial<TogetherSnapshot>) {
    this.snapshot = { ...this.snapshot, ...changes }
    for (const listener of this.listeners) listener()
  }
}
