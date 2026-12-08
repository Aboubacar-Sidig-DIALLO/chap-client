import { playSound } from "@/components/ui-sounds"
import { createAudioMeter, type AudioMeter } from "@/components/voice-audio"
import { closeAudioContext } from "@/lib/audio-context"
import type { ReactionEmoji } from "@/features/chat/lib/config"
import type { ChatUser } from "@/features/chat/types"
import { listen } from "@/features/chat/lib/socket"
import { formatNameList } from "@/features/chat/lib/format"
import { ACK_TIMEOUT_MS, ACTION_FAILED, settle } from "@/features/chat/lib/socket-ack"
import type {
  CallFlash,
  CallFloor,
  CallModeration,
  CallParticipant,
  CallReaction,
  CallRingAck,
  CallSignal,
} from "../types"
import type { CallSocket } from "./call-socket"
import {
  CAMERA_CONSTRAINTS,
  MICROPHONE_CONSTRAINTS,
  REACTION_LIFETIME_MS,
} from "./config"
import { FLASH_PIP_SECONDS, FLASH_WARNING_MS } from "./flash-call"
import { callAuthorityOf } from "./participants"
import { LinkQuality, QUALITY_INTERVAL_MS } from "./link-quality"
import { PeerLink } from "./peer-link"

const JOIN_TIMEOUT_MS = 8000
/** Durée de vie de l'annonce « Plus qu'une minute » : passé ce délai, elle n'a plus lieu d'être. */
const FLASH_WARNING_NOTICE_MS = 10_000

export type CallStatus = "idle" | "joining" | "joined"

/** Réaction qui s'envole de l'orbe de son auteur. */
export interface FloatingReaction {
  id: number
  peerId: string
  emoji: ReactionEmoji
}

/** Ce qui vient de se passer, à dire sur la scène ; `tone` choisit son icône. */
export interface CallNotice {
  text: string
  tone: "muted" | "unmuted" | "ringing" | "floor" | "host" | "ending" | "error"
}

/** Tout ce que l'interface affiche du direct ; remplacé (jamais modifié) à chaque changement. */
export interface CallSnapshot {
  status: CallStatus
  /** Participants du direct, vous compris une fois entré. */
  participants: CallParticipant[]
  /** La liste des participants a été reçue du serveur (sinon, elle n'est pas encore connue). */
  isSynced: boolean
  /** Votre identifiant dans le direct. */
  selfId: string | null
  isMuted: boolean
  /**
   * Votre micro a été coupé par un propriétaire ou administrateur (qui) :
   * seuls eux peuvent le réactiver. `null` : il est à vous.
   */
  micLockedBy: ChatUser | null
  /**
   * Le son des autres sort du haut-parleur ; sinon, de l'écouteur (à
   * l'oreille). Éteint par défaut, comme au téléphone : à vous de l’allumer au besoin.
   */
  isSpeakerOn: boolean
  /**
   * Vous avez été retiré du direct en cours (par qui) : vous en êtes sorti,
   * et n'y revenez pas de vous-même. `null` : rien ne vous en empêche.
   */
  removedBy: ChatUser | null
  /** Retiré, puis rajouté (par qui) : le direct vous attend de nouveau. */
  readmittedBy: ChatUser | null
  /** Tour de parole du direct de groupe ; `null` : chacun parle librement. */
  floor: CallFloor | null
  /**
   * L'appel en cours est un appel éclair (durée, heure de fin) : connu même
   * sans y être, pour l'annoncer avant de répondre. `null` sinon.
   */
  flash: CallFlash | null
  /** Votre caméra, quand elle est allumée. */
  cameraStream: MediaStream | null
  /** Son et image de chaque autre participant. */
  remoteStreams: ReadonlyMap<string, MediaStream>
  reactions: FloatingReaction[]
  /**
   * Participants dont on reçoit mal la voix (« Réseau faible ») : elle peut
   * hacher, de leur fait.
   */
  weakPeerIds: ReadonlySet<string>
  /** Toutes vos liaisons faiblissent à la fois : c'est votre réseau (« Votre réseau est faible »). */
  isOwnNetworkWeak: boolean
  /** Dernier problème à expliquer (micro refusé, direct complet…). */
  error: string | null
  /**
   * Ce qui vient de se passer, à dire sur la scène (« Léa a coupé votre
   * micro », « Micros coupés ») ; s'efface de lui-même.
   */
  notice: CallNotice | null
}

const INITIAL_SNAPSHOT: CallSnapshot = {
  status: "idle",
  participants: [],
  isSynced: false,
  selfId: null,
  isMuted: false,
  micLockedBy: null,
  isSpeakerOn: false,
  removedBy: null,
  readmittedBy: null,
  floor: null,
  flash: null,
  cameraStream: null,
  remoteStreams: new Map(),
  reactions: [],
  weakPeerIds: new Set(),
  isOwnNetworkWeak: false,
  error: null,
  notice: null,
}

const MEDIA_ERRORS = {
  micro: {
    NotAllowedError: "Autorisez le micro dans le navigateur pour rejoindre le direct",
    NotFoundError: "Aucun micro trouvé",
    NotReadableError: "Le micro est déjà utilisé par une autre application",
    default: "Impossible d'accéder au micro",
  },
  camera: {
    NotAllowedError: "Autorisez la caméra dans le navigateur",
    NotFoundError: "Aucune caméra trouvée",
    NotReadableError: "La caméra est déjà utilisée par une autre application",
    default: "Impossible d'accéder à la caméra",
  },
} as const

/** Le refus du navigateur, expliqué en une phrase. */
function describeMediaError(error: unknown, device: keyof typeof MEDIA_ERRORS) {
  const messages: Record<string, string> = MEDIA_ERRORS[device]
  const name = error instanceof DOMException ? error.name : ""
  return messages[name] ?? messages.default
}

/**
 * Le direct d'une conversation (appel audio et vidéo), indépendant de React : signalisation
 * par la connexion du chat (ou celle d'un invité), une liaison WebRTC par autre
 * participant (maillage), mesure du volume de chacun pour les orbes vocaux.
 */
export class CallSession {
  private snapshot = INITIAL_SNAPSHOT
  private readonly listeners = new Set<() => void>()
  private readonly links = new Map<string, PeerLink>()
  private readonly meters = new Map<string, AudioMeter>()
  private readonly levelReaders = new Map<string, () => number>()
  /** La qualité de chaque liaison, mesurée à intervalles réguliers. */
  private readonly qualities = new Map<string, LinkQuality>()
  private qualityTimer: ReturnType<typeof setInterval> | null = null
  /** Les alertes de fin d'un appel éclair (son et annonce), programmées à l'heure de fin. */
  private flashTimers: ReturnType<typeof setTimeout>[] = []
  private isMeasuring = false
  private micTrack: MediaStreamTrack | null = null
  private cameraTrack: MediaStreamTrack | null = null
  private audioContext: AudioContext | null = null
  /** Change à chaque entrée ou sortie : une entrée périmée s'abandonne d'elle-même. */
  private generation = 0
  private reactionId = 0
  private unlisten: (() => void) | null = null
  private readonly socket: CallSocket

  constructor(socket: CallSocket) {
    this.socket = socket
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

  /** Volume (0 à 1) d'un participant ; même fonction à chaque appel, lue à chaque image. */
  levelReader = (peerId: string) => {
    let reader = this.levelReaders.get(peerId)
    if (!reader) {
      reader = () => this.meters.get(peerId)?.getLevel() ?? 0
      this.levelReaders.set(peerId, reader)
    }
    return reader
  }

  /**
   * Écoute la signalisation (une seule fois, même appelée de nouveau). Elle
   * continue tant que la session n'est pas libérée (`dispose`) : l'appel
   * survit à la page qui l'a lancé.
   */
  attach = () => {
    if (this.unlisten) return
    this.unlisten = listen(this.socket, {
      "call:participants": this.handleParticipants,
      "call:signal": this.handleSignal,
      "call:reaction": this.handleReaction,
      "call:muted": this.handleMuted,
      "call:unmuted": this.handleUnmuted,
      "call:removed": this.handleRemoved,
      "call:floor": this.handleFloor,
      "call:flash": this.handleFlash,
      // Son micro se coupe avec la mise à jour du tour ; on dit qui a repris la parole.
      "call:floor-revoked": ({ by }: CallModeration) =>
        this.update({ notice: { text: `${by.name} vous a retiré la parole`, tone: "floor" } }),
      "call:readmitted": ({ by }: CallModeration) => this.update({ removedBy: null, readmittedBy: by }),
      // Entre amis, l'autre a raccroché ou refusé, ou personne n'a répondu.
      "call:ended": () => this.reset(null),
      // Le serveur nous a retiré du direct : on libère micro et caméra.
      disconnect: () => {
        if (this.snapshot.status !== "idle") {
          this.reset("Connexion perdue : vous avez quitté le direct")
        }
      },
    })
  }

  /** Quitte le direct et cesse d'écouter la signalisation. */
  dispose = () => {
    this.leave()
    this.unlisten?.()
    this.unlisten = null
  }

  // ── Actions ─────────────────────────────────────────────────────────────

  /**
   * Entre dans le direct, micro ouvert et caméra éteinte : la voix d'abord.
   * `flashMinutes` : lance un appel éclair de cette durée, qui se terminera
   * tout seul (sans effet sur un appel déjà en cours).
   */
  join = async (flashMinutes?: number) => {
    // Retiré du direct : on n'y entre pas de soi-même (le bandeau l'explique) ;
    // seuls le propriétaire ou un administrateur peuvent nous y rajouter.
    if (this.snapshot.status !== "idle" || this.snapshot.removedBy) return
    const generation = ++this.generation
    this.update({ status: "joining", error: null })

    // Créé dans le geste de l'utilisateur : le navigateur l'autorise à jouer.
    this.audioContext = new AudioContext()
    void this.audioContext.resume()

    let micTrack: MediaStreamTrack
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: MICROPHONE_CONSTRAINTS })
      micTrack = stream.getAudioTracks()[0]
    } catch (error) {
      if (generation === this.generation) this.reset(describeMediaError(error, "micro"))
      return
    }
    if (generation !== this.generation) return micTrack.stop()
    this.micTrack = micTrack

    try {
      const ack = await this.socket
        .timeout(JOIN_TIMEOUT_MS)
        .emitWithAck("call:join", { audio: true, video: false, flashMinutes })
      // Raccroché pendant l’entrée : le serveur a pu déjà nous enregistrer et
      // faire sonner l’autre — il faut couper tout de suite, sinon ça sonne
      // jusqu’au délai d’abandon.
      if (generation !== this.generation) {
        if (ack.ok) this.socket.emit("call:leave")
        return
      }
      if (!ack.ok) return this.reset(ack.error)

      const selfId = this.socket.id ?? null
      if (selfId) this.meter(selfId, new MediaStream([micTrack]))
      this.update({ status: "joined", selfId, readmittedBy: null })
      // Direct déjà bien rempli : on entre micro coupé, libre de l'ouvrir pour parler.
      // Coupé avant toute liaison : pas un mot ne part par mégarde.
      if (ack.mutedOnArrival) this.muteOnArrival(ack.participants.length)
      // Micro bloqué, ou tour de parole qui n'est pas le nôtre : on entre micro coupé.
      this.enforceMicRules()
      for (const participant of ack.participants) this.connect(participant.peerId, true)
      this.qualityTimer = setInterval(() => void this.measureLinks(), QUALITY_INTERVAL_MS)
      // Appel éclair déjà en cours : ses alertes de fin sont programmées dès l'entrée.
      this.scheduleFlashAlerts()
    } catch {
      if (generation === this.generation) this.reset("Le direct ne répond pas, réessayez")
    }
  }

  leave = () => {
    if (this.snapshot.status === "idle") return
    this.socket.emit("call:leave")
    this.reset(null)
  }

  /** Refuse l'appel d'un ami qui sonne : il s'arrête aussi chez lui. */
  decline = () => {
    if (this.snapshot.status === "idle") this.socket.emit("call:decline")
  }

  toggleMute = () => {
    // Micro bloqué, ou pas notre tour de parole : on ne le rallume pas soi-même.
    if (!this.micTrack || (!this.micTrack.enabled && !this.mayTalk())) return
    this.micTrack.enabled = !this.micTrack.enabled
    this.update({ isMuted: !this.micTrack.enabled })
    this.announceMedia()
  }

  /** Bascule le son entre haut-parleur et écouteur : un choix local, qui ne regarde que vous. */
  toggleSpeaker = () => {
    if (this.snapshot.status === "idle") return
    this.update({ isSpeakerOn: !this.snapshot.isSpeakerOn })
  }

  /**
   * Allume ou éteint la caméra. Rejette une `Error` lisible si elle est
   * inaccessible (la touche caméra l'affiche).
   */
  setCamera = async (on: boolean) => {
    if (!on) {
      this.cameraTrack?.stop()
      this.cameraTrack = null
      this.sendTrack("video", null)
      this.update({ cameraStream: null })
      this.announceMedia()
      return
    }

    const generation = this.generation
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: CAMERA_CONSTRAINTS })
    } catch (error) {
      throw new Error(describeMediaError(error, "camera"))
    }
    if (generation !== this.generation || this.snapshot.status !== "joined") {
      for (const track of stream.getTracks()) track.stop()
      return
    }

    this.cameraTrack = stream.getVideoTracks()[0]
    this.sendTrack("video", this.cameraTrack)
    this.update({ cameraStream: stream })
    this.announceMedia()
  }

  react = (emoji: ReactionEmoji) => {
    if (this.snapshot.status === "joined") this.socket.emit("call:react", emoji)
  }

  dismissError = () => this.update({ error: null })

  dismissNotice = () => this.update({ notice: null })

  // ── Gestion du direct (propriétaire et administrateurs) ─────────────────
  // Le serveur revérifie chaque droit ; la réponse est l'erreur à afficher, ou `null`.

  /** Coupe et bloque le micro d'un participant : lui ne pourra pas le rallumer. */
  muteParticipant = (peerId: string) =>
    new Promise<string | null>((resolve) =>
      this.socket.timeout(ACK_TIMEOUT_MS).emit("call:mute", peerId, settle(resolve))
    )

  /** Réactive le micro bloqué d'un participant : il se rouvre chez lui. */
  unmuteParticipant = (peerId: string) =>
    new Promise<string | null>((resolve) =>
      this.socket.timeout(ACK_TIMEOUT_MS).emit("call:unmute", peerId, settle(resolve))
    )

  /** Coupe et bloque tous les micros qu'on a le droit de gérer. */
  muteAll = async () => {
    const error = await new Promise<string | null>((resolve) =>
      this.socket.timeout(ACK_TIMEOUT_MS).emit("call:mute-all", settle(resolve))
    )
    this.update({
      notice: error
        ? { text: error, tone: "error" }
        : { text: "Micros coupés : vous seuls pouvez les réactiver", tone: "muted" },
    })
  }

  /** Réactive tous les micros bloqués qu'on a le droit de gérer. */
  unmuteAll = async () => {
    const error = await new Promise<string | null>((resolve) =>
      this.socket.timeout(ACK_TIMEOUT_MS).emit("call:unmute-all", settle(resolve))
    )
    this.update({
      notice: error ? { text: error, tone: "error" } : { text: "Micros réactivés", tone: "unmuted" },
    })
  }

  /**
   * Fait sonner ces membres pour le direct en cours ; la scène dit chez qui
   * ça sonne. Renvoie l'erreur à afficher, ou `null`.
   */
  ringMembers = async (members: { id: string; name: string }[]): Promise<string | null> => {
    let ack: CallRingAck
    try {
      ack = await this.socket.timeout(ACK_TIMEOUT_MS).emitWithAck(
        "call:ring",
        members.map((member) => member.id)
      )
    } catch {
      return ACTION_FAILED
    }
    if (!ack.ok) return ack.error

    const names = members.filter((member) => ack.rungIds.includes(member.id)).map((member) => member.name)
    this.update({ notice: { text: `Ça sonne chez ${formatNameList(names, 3)}`, tone: "ringing" } })
    return null
  }

  // ── Tour de parole ──────────────────────────────────────────────────────
  // Le serveur revérifie chaque demande ; un refus s'affiche sur la scène.

  /** Active ou désactive le tour de parole (propriétaire et administrateurs). */
  setFloorMode = (enabled: boolean) => this.floorAction((ack) => this.socket.timeout(ACK_TIMEOUT_MS).emit("call:floor-mode", enabled, ack))

  requestFloor = () => this.floorAction((ack) => this.socket.timeout(ACK_TIMEOUT_MS).emit("call:floor-request", ack))

  cancelFloorRequest = () => this.floorAction((ack) => this.socket.timeout(ACK_TIMEOUT_MS).emit("call:floor-cancel", ack))

  /** Rend la parole : elle passe au premier de la file. */
  releaseFloor = () => this.floorAction((ack) => this.socket.timeout(ACK_TIMEOUT_MS).emit("call:floor-release", ack))

  /** Donne la parole à quelqu'un de précis (propriétaire et administrateurs). */
  giveFloor = (peerId: string) =>
    this.floorAction((ack) => this.socket.timeout(ACK_TIMEOUT_MS).emit("call:floor-give", peerId, ack))

  /**
   * Retire la parole à l'orateur qui la monopolise (propriétaire et
   * administrateurs) : elle passe au premier de la file.
   */
  revokeFloor = () => this.floorAction((ack) => this.socket.timeout(ACK_TIMEOUT_MS).emit("call:floor-revoke", ack))

  private async floorAction(send: (ack: ReturnType<typeof settle>) => void) {
    const error = await new Promise<string | null>((resolve) => send(settle(resolve)))
    if (error) this.update({ notice: { text: error, tone: "error" } })
  }

  /** Retire un participant du direct : il n'y revient pas tant qu'il dure. */
  removeParticipant = (peerId: string) =>
    new Promise<string | null>((resolve) =>
      this.socket.timeout(ACK_TIMEOUT_MS).emit("call:remove", peerId, settle(resolve))
    )

  // ── Signalisation ───────────────────────────────────────────────────────

  private handleParticipants = (participants: CallParticipant[]) => {
    const wasManaging = this.isManagingHost(this.snapshot.participants)
    this.update({ participants, isSynced: true })
    // Appel terminé : un prochain repart de zéro, pour tout le monde.
    if (participants.length === 0 && (this.snapshot.removedBy || this.snapshot.readmittedBy)) {
      this.update({ removedBy: null, readmittedBy: null })
    }
    if (this.snapshot.status !== "joined") return

    // Micro bloqué (en revenant, ou depuis un autre onglet) : il reste coupé ici aussi.
    const self = participants.find((participant) => participant.peerId === this.snapshot.selfId)
    const micLockedBy = self?.micLockedBy ?? null
    if (micLockedBy?.id !== this.snapshot.micLockedBy?.id) this.update({ micLockedBy })
    this.enforceMicRules()

    // Hôte : on sait quand on prend la main sur le direct, et quand on la rend.
    const isManaging = this.isManagingHost(participants)
    if (self?.role === "host" && isManaging !== wasManaging) {
      this.update({
        notice: {
          text: isManaging
            ? "Vous êtes l’hôte : vous gérez le direct"
            : "Le propriétaire ou un administrateur est là : il gère le direct",
          tone: "host",
        },
      })
    }

    // Ceux qui sont partis : on ferme leur liaison.
    const present = new Set(participants.map((participant) => participant.peerId))
    for (const peerId of this.links.keys()) {
      if (!present.has(peerId)) this.disconnect(peerId)
    }
  }

  /** Êtes-vous l'hôte, et le gérez-vous (ni propriétaire ni administrateur présents) ? */
  private isManagingHost(participants: CallParticipant[]) {
    return callAuthorityOf(participants, this.selfUserId()) === "host"
  }

  private handleSignal = ({ peerId, data }: CallSignal) => {
    if (this.snapshot.status !== "joined") return
    // Un nouvel arrivant nous contacte : on lui répond par une liaison.
    const link = this.links.get(peerId) ?? this.connect(peerId, false)
    link.handleSignal(data).catch((error: unknown) => {
      console.error("Signal WebRTC rejeté", error)
    })
  }

  /**
   * Un propriétaire ou administrateur nous a retiré : on sort du direct (micro
   * et caméra libérés), et l'interface cesse de nous proposer d'y revenir.
   */
  private handleRemoved = ({ by }: CallModeration) => {
    if (this.snapshot.status !== "idle") this.reset(null)
    this.update({ removedBy: by, readmittedBy: null })
  }

  /**
   * Le tour de parole change : on le dit quand il commence ou s'arrête ; on
   * se tait dès qu'on n'a plus la parole, et notre micro s'ouvre quand elle
   * nous revient.
   */
  private handleFloor = (floor: CallFloor | null) => {
    const previous = this.snapshot.floor
    this.update({ floor })
    if (this.snapshot.status !== "joined" || !this.micTrack) return

    if (!previous && floor) {
      this.update({
        notice: { text: `${floor.enabledBy.name} organise la parole : demandez-la pour parler`, tone: "floor" },
      })
    } else if (previous && !floor) {
      this.update({ notice: { text: "Parole libre : chacun gère de nouveau son micro", tone: "floor" } })
    }

    const myId = this.selfUserId()
    const hasFloorNow = floor !== null && floor.speakerId === myId
    const hadFloor = previous?.speakerId === myId
    if (hasFloorNow && !hadFloor && !this.snapshot.micLockedBy) {
      this.micTrack.enabled = true
      this.update({ isMuted: false, notice: { text: "Vous avez la parole", tone: "floor" } })
      this.announceMedia()
      return
    }
    this.enforceMicRules()
  }

  /**
   * L'appel éclair change (entre amis, son minuteur part à la réponse) ou
   * prend fin : ses alertes se recalent sur la nouvelle heure de fin. C'est
   * le serveur qui met fin à l'appel.
   */
  private handleFlash = (flash: CallFlash | null) => {
    this.update({ flash })
    this.scheduleFlashAlerts()
  }

  /**
   * Les alertes de fin d'un appel éclair, où que l'on soit dans l'application
   * (scène ouverte, réduite, ou conversation quittée) :
   * - une minute avant : trois notes qui descendent, et « Plus qu'une minute »
   *   sur la scène, le temps de conclure ;
   * - les dernières secondes : un top par seconde (3, 2, 1).
   * Chacun les entend chez soi : elles ne passent pas dans l'appel. Une alerte
   * dont l'heure est déjà passée (arrivée tardive) ne sonne pas après coup.
   */
  private scheduleFlashAlerts() {
    this.clearFlashAlerts()
    const endsAt = this.snapshot.flash?.endsAt
    if (this.snapshot.status !== "joined" || !endsAt) return

    const at = (msBeforeEnd: number, alert: () => void) => {
      const delay = Date.parse(endsAt) - msBeforeEnd - Date.now()
      if (delay > 0) this.flashTimers.push(setTimeout(alert, delay))
    }
    const warning: CallNotice = { text: "Plus qu’une minute : pensez à conclure", tone: "ending" }
    at(FLASH_WARNING_MS, () => {
      playSound("ending", 0.8)
      this.update({ notice: warning })
    })
    // Scène réduite pendant l'annonce : elle ne doit pas réapparaître, périmée, plus tard.
    at(FLASH_WARNING_MS - FLASH_WARNING_NOTICE_MS, () => {
      if (this.snapshot.notice === warning) this.update({ notice: null })
    })
    for (const seconds of FLASH_PIP_SECONDS) at(seconds * 1000, () => playSound("pip", 0.7))
  }

  private clearFlashAlerts() {
    for (const timer of this.flashTimers) clearTimeout(timer)
    this.flashTimers = []
  }

  /** Notre identifiant d'utilisateur dans le direct (une fois entré). */
  private selfUserId() {
    return this.snapshot.participants.find((participant) => participant.peerId === this.snapshot.selfId)?.user.id
  }

  /** Peut-on ouvrir son micro ? Pas bloqué, et, au tour de parole, c'est le nôtre. */
  private mayTalk() {
    const { micLockedBy, floor } = this.snapshot
    return !micLockedBy && (!floor || floor.speakerId === this.selfUserId())
  }

  /** Micro ouvert alors qu'on ne peut pas parler : il se coupe. */
  private enforceMicRules() {
    if (this.micTrack?.enabled && !this.mayTalk()) this.silenceMic()
  }

  /** Un propriétaire ou administrateur a coupé notre micro : il l'est aussitôt, et le reste. */
  private handleMuted = ({ by }: CallModeration) => {
    if (!this.micTrack) return
    this.update({ micLockedBy: by, notice: { text: `${by.name} a coupé votre micro`, tone: "muted" } })
    this.silenceMic()
  }

  /** Un propriétaire ou administrateur a réactivé notre micro : il se rouvre, et redevient le nôtre. */
  private handleUnmuted = ({ by }: CallModeration) => {
    if (!this.micTrack) return
    this.micTrack.enabled = true
    this.update({
      isMuted: false,
      micLockedBy: null,
      notice: { text: `${by.name} a réactivé votre micro`, tone: "unmuted" },
    })
    this.announceMedia()
  }

  /** Entrée dans un direct où `present` personnes parlent déjà : micro coupé, et on dit pourquoi. */
  private muteOnArrival(present: number) {
    this.silenceMic()
    this.update({
      notice: { text: `${present} personnes déjà là : vous entrez micro coupé`, tone: "muted" },
    })
  }

  private silenceMic() {
    if (!this.micTrack) return
    this.micTrack.enabled = false
    this.update({ isMuted: true })
    this.announceMedia()
  }

  private handleReaction = ({ peerId, emoji }: CallReaction) => {
    if (this.snapshot.status !== "joined") return
    const reaction = { id: ++this.reactionId, peerId, emoji }
    this.update({ reactions: [...this.snapshot.reactions, reaction] })
    setTimeout(() => {
      this.update({
        reactions: this.snapshot.reactions.filter((item) => item.id !== reaction.id),
      })
    }, REACTION_LIFETIME_MS)
  }

  // ── Liaisons et médias ──────────────────────────────────────────────────

  private connect(peerId: string, initiator: boolean) {
    const selfId = this.snapshot.selfId ?? ""
    const link = new PeerLink({
      polite: selfId > peerId,
      initiator,
      tracks: { audio: this.micTrack, video: this.cameraTrack },
      sendSignal: (data) => this.socket.emit("call:signal", { peerId, data }),
      onTrack: (stream, kind) => {
        if (kind === "audio") this.meter(peerId, stream)
        const remoteStreams = new Map(this.snapshot.remoteStreams)
        remoteStreams.set(peerId, stream)
        this.update({ remoteStreams })
      },
    })
    this.links.set(peerId, link)
    return link
  }

  private disconnect(peerId: string) {
    this.links.get(peerId)?.close()
    this.links.delete(peerId)
    this.qualities.delete(peerId)
    this.updateNetwork()
    this.meters.get(peerId)?.disconnect()
    this.meters.delete(peerId)
    const remoteStreams = new Map(this.snapshot.remoteStreams)
    remoteStreams.delete(peerId)
    this.update({ remoteStreams })
  }

  private sendTrack(kind: "audio" | "video", track: MediaStreamTrack | null) {
    for (const link of this.links.values()) link.setTrack(kind, track)
  }

  private announceMedia() {
    this.socket.emit("call:media", { audio: !this.snapshot.isMuted, video: this.cameraTrack !== null })
  }

  /** Mesure le volume d'un flux, pour l'orbe de son participant. */
  private meter(peerId: string, stream: MediaStream) {
    if (!this.audioContext) return
    this.meters.get(peerId)?.disconnect()
    try {
      this.meters.set(peerId, createAudioMeter(this.audioContext, this.audioContext.createMediaStreamSource(stream)))
    } catch {
      // Mesure indisponible : l'orbe reste au repos, l'appel continue.
    }
  }

  // ── Qualité du réseau ───────────────────────────────────────────────────

  /**
   * Mesure chaque liaison (statistiques du navigateur) ; une liaison coupée
   * compte d'emblée comme faible. L'affichage ne change que si l'état change.
   */
  private async measureLinks() {
    if (this.isMeasuring) return
    this.isMeasuring = true
    const generation = this.generation
    let hasChanged = false
    try {
      for (const [peerId, link] of this.links) {
        let quality = this.qualities.get(peerId)
        if (!quality) {
          quality = new LinkQuality()
          this.qualities.set(peerId, quality)
        }
        const report = await link.getStats()
        if (generation !== this.generation || this.links.get(peerId) !== link) continue
        if (link.isInterrupted ? quality.observe(true) : quality.record(report)) hasChanged = true
      }
    } catch {
      // Liaison fermée pendant la mesure : la suivante fera mieux.
    } finally {
      this.isMeasuring = false
    }
    if (hasChanged && generation === this.generation) this.updateNetwork()
  }

  /**
   * Qui afficher en « Réseau faible ». Si toutes vos liaisons (deux au moins)
   * faiblissent ensemble, la cause est chez vous : on le dit une fois, sur
   * votre orbe, plutôt que sur celui de chacun.
   */
  private updateNetwork() {
    const weak = [...this.qualities].filter(([, quality]) => quality.isWeak).map(([peerId]) => peerId)
    const isOwnNetworkWeak = this.links.size >= 2 && weak.length === this.links.size
    const weakPeerIds = new Set(isOwnNetworkWeak ? [] : weak)

    const { weakPeerIds: current } = this.snapshot
    const isSame =
      isOwnNetworkWeak === this.snapshot.isOwnNetworkWeak &&
      weakPeerIds.size === current.size &&
      [...weakPeerIds].every((peerId) => current.has(peerId))
    if (!isSame) this.update({ weakPeerIds, isOwnNetworkWeak })
  }

  /** Quitte le direct localement : liaisons fermées, micro et caméra libérés. */
  private reset(error: string | null) {
    this.generation++
    this.clearFlashAlerts()
    if (this.qualityTimer) clearInterval(this.qualityTimer)
    this.qualityTimer = null
    for (const peerId of [...this.links.keys()]) this.disconnect(peerId)
    for (const meter of this.meters.values()) meter.disconnect()
    this.meters.clear()
    this.micTrack?.stop()
    this.cameraTrack?.stop()
    this.micTrack = null
    this.cameraTrack = null
    if (this.audioContext) closeAudioContext(this.audioContext)
    this.audioContext = null

    this.update({
      status: "idle",
      selfId: null,
      isMuted: false,
      micLockedBy: null,
      isSpeakerOn: false,
      cameraStream: null,
      remoteStreams: new Map(),
      reactions: [],
      weakPeerIds: new Set(),
      isOwnNetworkWeak: false,
      error,
      notice: null,
    })
  }

  private update(patch: Partial<CallSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch }
    for (const listener of this.listeners) listener()
  }
}
