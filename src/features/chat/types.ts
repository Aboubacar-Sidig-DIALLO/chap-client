import type { CallSummary } from "@/features/call/types"
import type { ConversationRights, GroupRole, GroupVoiceDescription, PublicUser } from "@/features/social/types"
import type { ReactionEmoji } from "./lib/config"

/** État d'envoi local d'un message (côté expéditeur). */
export type SendStatus = "sending" | "sent" | "failed"

/** État affiché d'un message : son envoi, puis sa réception et sa lecture par les autres. */
export type MessageStatus = SendStatus | "delivered" | "read"

/** `connecting` : première connexion ; `reconnecting` : après une perte de connexion. */
export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"

export interface ChatUser {
  id: string
  name: string
  /** Photo de profil (adresse relative à l'API) ; absente sans photo. */
  avatarUrl?: string
  /** Invité d'un appel de groupe, sans compte : présent le temps de l'appel seulement. */
  isGuest?: boolean
}

/** Métadonnées d'un message vocal, mesurées pendant l'enregistrement. */
export interface VoiceMetadata {
  durationMs: number
  /** Amplitudes de 0 à 100, une par barre affichée. */
  waveform: number[]
}

/** Métadonnées d'une image, mesurées avant l'envoi. */
export interface ImageMetadata {
  width: number
  height: number
  /** Couleur dominante, `#rrggbb`, affichée pendant le chargement. */
  color: string
}

export interface Attachment {
  id: string
  name: string
  mimeType: string
  /** Taille en octets. */
  size: number
  /** Chemin relatif à l'API, ex. `/attachments/<id>`. */
  url: string
  /** Présent pour un message vocal. */
  voice?: VoiceMetadata
  /** Présent pour une image affichable. */
  image?: ImageMetadata
}

/** Message tel qu'il est transmis par le serveur. */
export interface ServerMessage {
  id: string
  /** Numéro d'ordre attribué par le serveur (1, 2, 3…), base des accusés de lecture. */
  seq: number
  author: ChatUser
  /** Peut être vide si le message ne contient que des pièces jointes. */
  content: string
  attachments: Attachment[]
  /** Date ISO 8601, fixée par le serveur. */
  createdAt: string
  /**
   * Date ISO 8601 à laquelle le message disparaît pour tout le monde : une
   * heure après que le dernier destinataire l'a vu, ou sa limite de garde tant
   * que l'un d'eux ne l'a pas vu. Pour soi, voir `lifetimeFor` (`lib/expiry`).
   */
  expiresAt: string
  /** Le compte à rebours de chacun, qui ne part qu'à sa première vue. */
  countdown: MessageCountdown
  /** Participants ayant écouté le message vocal (hors auteur). */
  listenedBy: ChatUser[]
  /** Jusqu'où chaque participant a écouté le vocal, même partiellement. */
  listenProgress: ListenProgress[]
  /** Une réaction au plus par participant. */
  reactions: Reaction[]
  /** Le message auquel celui-ci répond (et, pour un vocal, à quel moment). */
  replyTo?: ReplyRef
  /** Trace d'un direct terminé (message déposé par le serveur, au nom de celui qui l'a lancé). */
  call?: CallSummary
  /** Supprimé par un modérateur du groupe : contenu effacé, seule reste cette mention. */
  deletedBy?: ChatUser
  /** Date ISO 8601 de la dernière modification par son auteur. */
  editedAt?: string
  /**
   * Vue unique : son texte ou ses pièces jointes ne sont jamais diffusés
   * (`content` et `attachments` sont vides), seulement annoncés ; chaque
   * destinataire l'ouvre une fois.
   */
  viewOnce?: ViewOnce
  /**
   * Vocal marqué important par son auteur, à l'envoi : il se distingue dans
   * la conversation et passe en tête de l'écoute enchaînée. Il ne traverse
   * pas pour autant les heures calmes.
   */
  important?: true
  /** Membres du groupe interpellés par « @Nom » dans le texte (vérifiés par le serveur). */
  mentions?: ChatUser[]
  /**
   * Vocal « à écouter ensemble » : tant que son auteur ne l'a pas lancé pour
   * tous, son fichier est retenu par le serveur (`attachments` est vide) et
   * personne ne peut l'écouter, pas même lui (voir `isSealed`).
   */
  premiere?: Premiere
  /**
   * Tour de table (groupes) : le vocal est une question posée à tous, et
   * chacun y répond d'un vocal. On ne découvre les réponses des autres
   * qu'après avoir répondu soi-même.
   */
  roundTable?: RoundTable
}

/** Le tour de table d'un message : sa question, et les réponses. */
export interface RoundTable {
  /** La question écrite (« Ta meilleure nouvelle de la semaine ? ») ; `null` : le vocal suffit. */
  question: string | null
  /** Par ordre d'arrivée. */
  answers: RoundTableAnswer[]
}

/**
 * Une réponse, vocale ou écrite : qui, quand, et son genre (pour un vocal,
 * sa durée et sa forme) — visibles de tous. Son contenu (`voice` ou `text`)
 * n'arrive qu'une fois qu'on a répondu soi-même.
 */
export interface RoundTableAnswer {
  user: ChatUser
  /** Date ISO 8601. */
  answeredAt: string
  kind: "voice" | "text"
  /** Vocal : sa durée et sa forme d'onde. */
  durationMs?: number
  waveform?: number[]
  voice?: Attachment
  text?: string
}

/** Ce qu'on répond à un tour de table : un vocal déjà envoyé, ou un texte. */
export type RoundTableReply = { attachment: Attachment } | { text: string }

/** Un vocal à écouter ensemble : ce qu'on en montre avant son lancement. */
export interface Premiere {
  /** Durée et forme d'onde, pour la carte scellée (rien du son lui-même). */
  durationMs: number
  waveform: number[]
  /** Date ISO 8601 de son lancement (ou de sa libération) ; absente : encore scellé. */
  releasedAt?: string
}

/** Un vocal à écouter ensemble que son auteur n'a pas encore lancé. */
export function isSealed(message: Pick<ServerMessage, "premiere">) {
  return message.premiere !== undefined && !message.premiere.releasedAt
}

/**
 * Le message attend ses destinataires : pour chacun, son heure ne commence
 * qu'une fois le message vu à l'écran. Un absent ne rate donc rien.
 */
export interface MessageCountdown {
  /** Destinataires (membres à l'envoi, hors auteur) qui ne l'ont pas encore vu. */
  waitingFor: string[]
  /** Pour ceux qui l'ont vu : la fin de leur heure (ISO 8601), par id. */
  endsAt: Record<string, string>
}

/** Le compte à rebours d'un message a changé (quelqu'un l'a vu, ou a quitté le groupe). */
export interface CountdownEvent {
  messageId: string
  expiresAt: string
  countdown: MessageCountdown
}

/** Genre d'un contenu à vue unique (un texte ou une pièce jointe) : tout ce qu'on en sait avant de l'ouvrir. */
export type ViewOnceKind = "text" | ViewOnceFileKind

/** Genre d'une pièce jointe à vue unique. */
export type ViewOnceFileKind = "voice" | "image" | "video" | "file"

export interface ViewOnceItem {
  kind: ViewOnceKind
  /** Durée d'un vocal. */
  durationMs?: number
}

export interface ViewOnce {
  items: ViewOnceItem[]
  /** Destinataires qui l'ont ouvert (et ne peuvent plus le rouvrir). */
  openedBy: ChatUser[]
}

/** Pièce jointe à vue unique remise à l'ouverture, téléchargeable une minute. */
export interface ViewOnceFile {
  kind: ViewOnceFileKind
  name: string
  mimeType: string
  /** Chemin relatif à l'API : `/attachments/once/<ticket>`. */
  url: string
  /** Durée et forme d'onde d'un vocal. */
  voice?: VoiceMetadata
}

export interface Reaction {
  user: ChatUser
  emoji: ReactionEmoji
  /** Posée sur un moment précis du vocal (ms depuis son début) ; absente : sur tout le message. */
  atMs?: number
}

/**
 * Référence au message cité, jamais une copie : il est retrouvé dans la
 * conversation, et un message retiré ou supprimé ne survit pas dans ses réponses.
 */
export interface ReplyRef {
  messageId: string
  /** Moment précis du vocal cité (ms depuis son début). */
  atMs?: number
}

/** Part d'un vocal déjà entendue par un participant (ne recule jamais). */
export interface ListenProgress {
  user: ChatUser
  /** Entier de 0 à 100. */
  percent: number
}

/** Options d'envoi d'un message. */
export interface SendOptions {
  /** Fixé à l'avance pour un vocal parlé en direct (talkie-walkie). */
  id?: string
  /** Vue unique (un texte seul ou des pièces jointes seules) : chaque destinataire ne l'ouvre qu'une fois. */
  viewOnce?: boolean
  /** Vocal marqué important (un vocal ordinaire seulement). */
  important?: boolean
  /** Vocal à écouter ensemble : scellé jusqu'à ce qu'on le lance pour tous (groupes). */
  together?: boolean
  /** Tour de table : le vocal est une question posée au groupe ; `question` : sa version écrite. */
  roundTable?: { question: string | null }
  /** Le message auquel on répond (et, pour un vocal, à quel moment). */
  replyTo?: ReplyRef
  /** Membres mentionnés (« @Nom ») ; le serveur ne garde que ceux encore dans le texte. */
  mentions?: ChatUser[]
}

/**
 * Envoie un message (texte, fichiers, vocal, selfie). Programmé pour plus
 * tard, il peut être refusé : la promesse résout alors `false`, et l'appelant
 * garde de quoi réessayer.
 */
export type SendHandler = (
  content: string,
  attachments: Attachment[],
  options?: SendOptions
) => void | Promise<boolean>

/** Ce qu'un participant est en train de faire. */
export type UserActivity = "typing" | "recording"

export interface ActiveUser {
  user: ChatUser
  activity: UserActivity
}

/** Participant en train d'écouter un vocal, à l'instant même. */
export interface LiveListener {
  user: ChatUser
  messageId: string
}

/** Message affiché : enrichi du statut d'envoi, propre au client. */
export interface ChatMessage extends Omit<ServerMessage, "seq"> {
  /** Absent tant que le serveur n'a pas confirmé le message. */
  seq?: number
  status: SendStatus
}

/**
 * Accusé d'un utilisateur, sous forme de curseurs : les messages dont le `seq`
 * est ≤ `deliveredSeq` ont été reçus par son navigateur, ceux ≤ `readSeq` ont
 * été affichés à son écran.
 */
export interface ReadReceipt {
  user: ChatUser
  deliveredSeq: number
  readSeq: number
}

/** Conversation à ouvrir : avec un ami ou d'un groupe (le serveur vérifie l'accès). */
export type ConversationRef =
  | { type: "direct"; userId: string }
  | { type: "group"; groupId: string }

/** Ce que le serveur dit de la conversation ouverte. */
export interface ConversationInfo {
  type: ConversationRef["type"]
  title: string
  /** Photo du groupe, relative à l'API ; `null` sinon. */
  photoUrl: string | null
  /** Ce que l'utilisateur peut y faire (écrire, parler, appeler, modérer). */
  rights: ConversationRights
  /** Son rôle (entre amis : `member`) : le propriétaire peut déverrouiller le groupe d'ici. */
  role: GroupRole
  /** Groupe éphémère, ou ami tempo : la date de dissolution (ISO 8601) ; `null` sinon. */
  expiresAt: string | null
  /** Ami tempo : vous avez choisi de garder ce lien (son choix à lui ne vous est jamais dit). */
  isKept: boolean
  /** Appel de groupe prévu : son heure, qui l'a prévu, son sujet et ses détails ; `null` sinon. */
  scheduledCall: ConversationScheduledCall | null
  /** Les membres du groupe, qu'on peut mentionner (« @Nom ») ; vide entre amis. */
  members: PublicUser[]
  /** Rôle de chaque membre : ne proposer de supprimer que ce qu'on peut supprimer. Vide entre amis. */
  rolesByUser: Record<string, GroupRole>
}

/** Un appel de groupe prévu, tel qu'une conversation ouverte le montre. */
export interface ConversationScheduledCall {
  /** Date ISO 8601. */
  at: string
  /** Qui l'a prévu ; `null` s'il a supprimé son compte depuis. */
  by: { id: string; name: string } | null
  title: string | null
  description: string | null
  /** Ses détails de vive voix, à la place de l'écrit. */
  voice: GroupVoiceDescription | null
}

/** Pourquoi la conversation n'est pas (ou plus) accessible. */
export type ConversationUnavailableReason = "forbidden" | "closed"
