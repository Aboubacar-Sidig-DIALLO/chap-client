export { API_URL } from "@/lib/config"

/** Limites — à garder synchronisées avec le serveur (`sse/src/attachments/attachments.constants.ts`). */
export const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 Mo
export const MAX_ATTACHMENTS_PER_MESSAGE = 10
export const MAX_VOICE_DURATION_MS = 5 * 60 * 1000 // 5 min
/** Nombre de barres de la forme d'onde d'un vocal (64 au plus côté serveur). */
export const WAVEFORM_BARS = 48

/** En dessous, l'enregistrement est jugé accidentel et n'est pas envoyé. */
export const MIN_VOICE_DURATION_MS = 1000

/** Formats audio lus dans le chat (les mêmes que ceux servis tels quels par le serveur). */
export const PLAYABLE_AUDIO_TYPES: ReadonlySet<string> = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/aac",
  "audio/wav",
])

/** Vidéos lues par un navigateur sans module (vue unique) — mêmes que le serveur (`sse/src/chat/view-once.ts`). */
export const PLAYABLE_VIDEO_TYPES: ReadonlySet<string> = new Set([
  "video/mp4",
  "video/webm",
  "video/ogg",
  "video/quicktime",
])

/** Réactions suggérées (raccourcis) ; tout autre emoji reste accepté (`isReactionEmoji`). */
export const REACTION_EMOJIS = ["❤️", "😂", "🔥", "👏", "😮", "🙏"] as const

/** Une réaction : emoji Unicode (suggéré ou choisi librement). */
export type ReactionEmoji = string

/** Longueur max d'un emoji (séquences ZWJ incluses), anti-abus. */
const MAX_REACTION_EMOJI_LENGTH = 32

/** Ce qui fait d'un graphème un emoji : pictogramme, drapeau ou touche (1️⃣). */
const EMOJI_MARK = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" })

/**
 * Un seul emoji, et rien d'autre : ni texte autour (« a😂b »), ni plusieurs
 * emojis. Les six raccourcis et tout emoji du sélecteur y passent. Même règle
 * que le serveur (`sse/src/chat/chat.constants.ts`) : à garder identiques.
 */
export function isReactionEmoji(value: unknown): value is ReactionEmoji {
  if (typeof value !== "string") return false
  if (value.length === 0 || value.length > MAX_REACTION_EMOJI_LENGTH) return false
  const [first, second] = graphemes.segment(value)
  return second === undefined && EMOJI_MARK.test(first.segment)
}

/** Réactions qu'un participant peut poser sur les moments d'un même vocal (comme le serveur). */
export const MAX_MOMENT_REACTIONS = 12

/** Formats affichés en aperçu ; les autres fichiers sont proposés au téléchargement. */
export const PREVIEWABLE_IMAGE_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
])

/**
 * Ce qu'il reste à vivre à un message (et à ses pièces jointes) une fois vu :
 * son compte à rebours ne part, pour chacun, qu'au moment où il le voit.
 * À garder synchronisé avec le serveur (`sse/src/chat/chat.constants.ts`).
 */
export const MESSAGE_TTL_MS = 60 * 60 * 1000
/**
 * Limite de garde d'un message qu'un destinataire n'a pas encore vu : il
 * l'attend, mais pas indéfiniment. À garder synchronisé avec le serveur.
 */
export const UNSEEN_MESSAGE_TTL_MS = 7 * 24 * 60 * 60 * 1000
/** Fréquence à laquelle les messages expirés sont retirés de l'écran. */
export const EXPIRY_CHECK_INTERVAL_MS = 15 * 1000

/**
 * « Où en est chacun » sur l'onde (petits avatars là où chaque membre s'est
 * arrêté) : réservé aux groupes de 20 membres au plus, créateur compris.
 * Au-delà, les avatars ne tiennent plus lisiblement sur une bulle : l'accusé
 * d'écoute (« Écouté à 42 % ») suffit.
 */
export const MAX_GROUP_LISTENER_AVATARS_DISPLAY = 20
