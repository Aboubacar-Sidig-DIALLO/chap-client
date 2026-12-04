import type { Attachment, ViewOnceFile, ViewOnceFileKind, ViewOnceItem, ViewOnceKind } from "../types"
import {
  API_URL,
  PLAYABLE_AUDIO_TYPES,
  PLAYABLE_VIDEO_TYPES,
  PREVIEWABLE_IMAGE_TYPES,
} from "./config"
import { formatDuration } from "./format"

/**
 * Vue unique : un texte, un vocal, une photo, une vidéo ou un fichier que
 * chaque destinataire n'ouvre qu'une fois. Ici, ce qu'on en dit (libellés,
 * nommés selon le contenu : lecture, écoute, vue ou ouverture unique) et la
 * façon de l'ouvrir sans le laisser traîner (mémoire seulement).
 */

/** Genre d'une pièce jointe (même règle que le serveur, `sse/src/chat/view-once.ts`). */
function kindOf(attachment: Attachment): ViewOnceFileKind {
  if (attachment.voice || attachment.mimeType.startsWith("audio/")) return "voice"
  if (attachment.image) return "image"
  if (PLAYABLE_VIDEO_TYPES.has(attachment.mimeType)) return "video"
  return "file"
}

/** L'annonce d'une pièce jointe : son genre et, pour un vocal, sa durée. */
export function toViewOnceItem(attachment: Attachment): ViewOnceItem {
  const kind = kindOf(attachment)
  return attachment.voice ? { kind, durationMs: attachment.voice.durationMs } : { kind }
}

/** L'annonce d'un message à vue unique : « un texte » (jamais sa longueur), ou ses pièces jointes. */
export function viewOnceItems(content: string, attachments: Attachment[]): ViewOnceItem[] {
  return content ? [{ kind: "text" }] : attachments.map(toViewOnceItem)
}

interface KindCopy {
  singular: string
  plural: string
  /** « Écouter », « Voir », « Ouvrir ». */
  open: string
  /** Après l'ouverture, côté destinataire : « Vocal écouté », « Photos vues »… */
  opened: (count: number) => string
  /** Côté auteur : « Écouté par Léa », « Vu par 2 sur 3 »… */
  doneBy: string
  /** « Pas encore écouté », « Pas encore vu »… */
  pending: string
}

const COPY: Record<ViewOnceKind, KindCopy> = {
  text: {
    singular: "Message",
    plural: "messages",
    open: "Lire",
    opened: (count) => (count > 1 ? "Messages lus" : "Message lu"),
    doneBy: "Lu par",
    pending: "Pas encore lu",
  },
  voice: {
    singular: "Vocal",
    plural: "vocaux",
    open: "Écouter",
    opened: (count) => (count > 1 ? "Vocaux écoutés" : "Vocal écouté"),
    doneBy: "Écouté par",
    pending: "Pas encore écouté",
  },
  image: {
    singular: "Photo",
    plural: "photos",
    open: "Voir",
    opened: (count) => (count > 1 ? "Photos vues" : "Photo vue"),
    doneBy: "Vu par",
    pending: "Pas encore vu",
  },
  video: {
    singular: "Vidéo",
    plural: "vidéos",
    open: "Voir",
    opened: (count) => (count > 1 ? "Vidéos vues" : "Vidéo vue"),
    doneBy: "Vu par",
    pending: "Pas encore vu",
  },
  file: {
    singular: "Fichier",
    plural: "fichiers",
    open: "Ouvrir",
    opened: (count) => (count > 1 ? "Fichiers ouverts" : "Fichier ouvert"),
    doneBy: "Ouvert par",
    pending: "Pas encore ouvert",
  },
}

/** Plusieurs genres mêlés (une photo et un fichier…). */
const MIXED_COPY: KindCopy = {
  singular: "Pièce jointe",
  plural: "pièces jointes",
  open: "Ouvrir",
  opened: () => "Pièces jointes ouvertes",
  doneBy: "Ouvert par",
  pending: "Pas encore ouvert",
}

/** Photos et vidéos mêlées : elles se voient toutes. */
const MEDIA_COPY: KindCopy = {
  singular: "Média",
  plural: "photos et vidéos",
  open: "Voir",
  opened: () => "Photos et vidéos vues",
  doneBy: "Vu par",
  pending: "Pas encore vu",
}

export interface ViewOnceSummary {
  /** Le genre commun ; `null` s'ils sont mêlés. */
  kind: ViewOnceKind | null
  /** « Vocal · 0:12 », « Photo », « 3 photos »… */
  title: string
  copy: KindCopy
  /** « Lecture unique », « Écoute unique », « Vue unique » ou « Ouverture unique ». */
  modeLabel: string
}

/** Ce qu'on peut dire d'un message à vue unique sans l'ouvrir. */
export function summarizeViewOnce(items: ViewOnceItem[]): ViewOnceSummary {
  const kinds = new Set(items.map((item) => item.kind))
  const kind = kinds.size === 1 ? items[0].kind : null
  const mode = viewOnceModeOf(kinds)
  const copy = kind ? COPY[kind] : mode === "view" ? MEDIA_COPY : MIXED_COPY
  const count = items.length

  let title = count > 1 ? `${count} ${copy.plural}` : copy.singular
  const duration = items[0]?.durationMs
  if (count === 1 && kind === "voice" && duration) {
    title = `${title} · ${formatDuration(duration)}`
  }
  return { kind, title, copy, modeLabel: VIEW_ONCE_MODES[mode].label }
}

/** Une ligne pour citer un message à vue unique : « Photo · vue unique ». */
export function describeViewOnce(items: ViewOnceItem[]) {
  const { title, modeLabel } = summarizeViewOnce(items)
  return `${title} · ${modeLabel.toLowerCase()}`
}

/**
 * Le nom de la vue unique suit le geste qu'elle limite : on lit un texte, on
 * écoute un vocal, on voit une photo ou une vidéo, on ouvre un fichier.
 * Mêmes mots que les notifications du serveur (`sse/src/push/push.notifications.ts`).
 */
export type ViewOnceMode = "read" | "listen" | "view" | "open"

interface ModeCopy {
  /** « Lecture unique », « Écoute unique »… */
  label: string
  /** Ce qu'elle garantit, en une ligne (le sujet est « votre message »). */
  hint: string
}

export const VIEW_ONCE_MODES: Record<ViewOnceMode, ModeCopy> = {
  read: { label: "Lecture unique", hint: "Ne pourra être lu qu’une seule fois" },
  listen: { label: "Écoute unique", hint: "Ne pourra être écouté qu’une seule fois" },
  view: { label: "Vue unique", hint: "Ne pourra être vu qu’une seule fois" },
  open: { label: "Ouverture unique", hint: "Ne pourra être ouvert qu’une seule fois" },
}

const MODE_OF_KIND: Record<ViewOnceKind, ViewOnceMode> = {
  text: "read",
  voice: "listen",
  image: "view",
  video: "view",
  file: "open",
}

/**
 * Le mode d'un ensemble de contenus : celui de leur genre commun ; photos et
 * vidéos mêlées se voient encore ; tout autre mélange s'ouvre.
 */
export function viewOnceModeOf(kinds: Iterable<ViewOnceKind>): ViewOnceMode {
  const modes = new Set(Array.from(kinds, (kind) => MODE_OF_KIND[kind]))
  if (modes.size === 1) return modes.values().next().value ?? "open"
  return "open"
}

/** « Lecture unique », « Écoute unique », « Vue unique » ou « Ouverture unique ». */
export function viewOnceModeLabel(kinds: Iterable<ViewOnceKind>) {
  return VIEW_ONCE_MODES[viewOnceModeOf(kinds)].label
}

/**
 * Genre d'un fichier encore en préparation (avant son envoi), pour nommer
 * la vue unique avant même qu'il parte. Même règle que `kindOf`, d'après son type.
 */
export function viewOnceKindOfFile(file: File): ViewOnceFileKind {
  if (file.type.startsWith("audio/")) return "voice"
  if (PREVIEWABLE_IMAGE_TYPES.has(file.type)) return "image"
  if (PLAYABLE_VIDEO_TYPES.has(file.type)) return "video"
  return "file"
}

/**
 * Type sous lequel le contenu est mis en mémoire. Seuls les formats affichés
 * tels quels le gardent ; tout le reste devient un flux d'octets, que le
 * navigateur n'interprétera jamais (pas de HTML ni de SVG actif).
 */
function safeType({ kind, mimeType }: ViewOnceFile) {
  if (kind === "voice" && PLAYABLE_AUDIO_TYPES.has(mimeType)) return mimeType
  if (kind === "image" && PREVIEWABLE_IMAGE_TYPES.has(mimeType)) return mimeType
  if (kind === "video" && PLAYABLE_VIDEO_TYPES.has(mimeType)) return mimeType
  return "application/octet-stream"
}

/** Pièce jointe ouverte : en mémoire (`blob:`), à libérer à la fermeture. */
export interface OpenedFile extends ViewOnceFile {
  objectUrl: string
}

/**
 * Télécharge les fichiers d'un message à vue unique (avec la session : le
 * ticket n'est valable que pour soi) et les garde en mémoire, jamais en
 * cache ni sur le disque. Rejette si l'un d'eux n'arrive pas, ou si
 * `signal` interrompt le chargement (visionneuse fermée entre-temps).
 */
export async function loadViewOnceFiles(
  files: ViewOnceFile[],
  { signal }: { signal?: AbortSignal } = {}
): Promise<OpenedFile[]> {
  const opened: OpenedFile[] = []
  try {
    for (const file of files) {
      const response = await fetch(`${API_URL}${file.url}`, {
        credentials: "include",
        cache: "no-store",
        signal,
      })
      if (!response.ok) throw new Error("Ce contenu n'est plus disponible")
      const blob = new Blob([await response.arrayBuffer()], { type: safeType(file) })
      opened.push({ ...file, objectUrl: URL.createObjectURL(blob) })
    }
    return opened
  } catch (error) {
    releaseViewOnceFiles(opened)
    throw error
  }
}

export function releaseViewOnceFiles(files: OpenedFile[]) {
  for (const file of files) URL.revokeObjectURL(file.objectUrl)
}
