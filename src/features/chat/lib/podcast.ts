import { capitalize, greeting, pick, spokenFirstName, spokenGroup } from "@/lib/spoken"
import type { ChatMessage } from "../types"

/**
 * Le mode podcast : toute une conversation de groupe écoutée d'une traite,
 * ses vocaux et ceux des autres, dans l'ordre, chaque voix annoncée — comme
 * un épisode qu'on rattrape pendant un trajet.
 *
 * Ici, ce que dit l'annonce, à la manière d'un animateur (règles communes
 * dans `lib/spoken`) : on nomme la voix quand elle change — pas à chaque vocal
 * d'une même personne —, et on dit le temps passé quand la discussion a fait
 * une pause.
 */

/** Un épisode, tel qu'affiché (court, pour tenir sur une ligne) : « 12 vocaux · 4 min », « 2 vocaux · 45 s ». */
export function formatPodcastPlan({ count, listenMs }: { count: number; listenMs: number }) {
  const seconds = Math.round(listenMs / 1000)
  const length = seconds < 60 ? `${Math.max(seconds, 1)} s` : `${Math.round(seconds / 60)} min`
  return `${count === 1 ? "1 vocal" : `${count} vocaux`} · ${length}`
}

/** Au-delà de cet écart entre deux vocaux, l'annonce dit le temps passé. */
const PAUSE_WORTH_SAYING_MS = 10 * 60_000

function firstName(message: ChatMessage) {
  return spokenFirstName(message.author.name)
}

function isOwn(message: ChatMessage, currentUserId: string) {
  return message.author.id === currentUserId
}

/** « 20 minutes », « une heure », « 2 heures ». */
function spokenGap(ms: number) {
  const minutes = Math.round(ms / 60_000)
  if (minutes < 60) return `${minutes} minutes`
  const hours = Math.round(minutes / 60)
  return hours === 1 ? "une heure" : `${hours} heures`
}

/** « moins d'une minute », « environ 4 minutes ». */
function spokenLength(ms: number) {
  const minutes = Math.round(ms / 60_000)
  if (minutes < 1) return "moins d'une minute"
  return minutes === 1 ? "environ une minute" : `environ ${minutes} minutes`
}

interface IntroContext {
  groupName: string
  /** Le premier vocal de l'épisode. */
  first: ChatMessage
  /** Nombre de vocaux et durée d'écoute de l'épisode (à la vitesse choisie). */
  total: number
  listenMs: number
  /** On rattrape les vocaux pas encore écoutés, plutôt que tout depuis le début. */
  isCatchUp: boolean
  /** L'épisode commence à un vocal choisi, pas au premier de la conversation. */
  isFromChosenVoice?: boolean
  currentUserId: string
  now?: Date
}

/**
 * L'ouverture de l'épisode :
 * - « Bonjour ! Dans le groupe Rando, 3 vocaux vous attendent, environ 2 minutes d'écoute. On commence avec Léa. »
 * - « Bonsoir ! Voici le groupe Rando, en podcast. 12 vocaux, environ 4 minutes d'écoute. C'est Tom qui ouvre. »
 */
export function podcastIntro({
  groupName,
  first,
  total,
  listenMs,
  isCatchUp,
  isFromChosenVoice = false,
  currentUserId,
  now = new Date(),
}: IntroContext) {
  const hello = `${greeting(now)} !`
  const group = spokenGroup(groupName)
  const length = `${spokenLength(listenMs)} d'écoute`
  const opener = isOwn(first, currentUserId)
    ? "On commence avec vous."
    : isCatchUp
      ? `On commence avec ${firstName(first)}.`
      : `C'est ${firstName(first)} qui ouvre.`

  if (isCatchUp) {
    const waiting = total === 1 ? "un vocal vous attend" : `${total} vocaux vous attendent`
    return `${hello} Dans ${group}, ${waiting}, ${length}. ${opener}`
  }
  const count = total === 1 ? "Un seul vocal" : `${total} vocaux`
  const since = isFromChosenVoice ? `, à partir de ${spokenTime(first.createdAt)}` : ""
  return `${hello} Voici ${group}, en podcast${since}. ${count}, ${length}. ${opener}`
}

/** « 14 h 05 », « 9 h » : l'heure telle qu'on la dit. */
function spokenTime(isoDate: string) {
  const date = new Date(isoDate)
  const minutes = date.getMinutes()
  return `${date.getHours()} h${minutes > 0 ? ` ${String(minutes).padStart(2, "0")}` : ""}`
}

interface StepContext {
  message: ChatMessage
  previous: ChatMessage
  /** Sa place (à partir de 1) et la taille de l'épisode. */
  position: number
  total: number
  currentUserId: string
}

/**
 * Ce qui se dit avant un vocal de l'épisode ; `null` : rien, la même personne
 * continue (la tonalité de passage suffit).
 * - « Au tour de Tom. » / « Voici Sami. » / « Et maintenant, vous. »
 * - « 20 minutes plus tard, Léa revient. »
 * - « Attention, Tom a marqué ce vocal comme important. »
 * - « Et pour finir, Léa. »
 */
export function podcastAnnouncement({ message, previous, position, total, currentUserId }: StepContext) {
  const own = isOwn(message, currentUserId)
  const name = firstName(message)
  const gapMs = Date.parse(message.createdAt) - Date.parse(previous.createdAt)
  const isSameSpeaker = message.author.id === previous.author.id

  // La discussion a fait une pause : on le dit, comme on situerait un souvenir.
  if (gapMs >= PAUSE_WORTH_SAYING_MS) {
    const later = capitalize(`${spokenGap(gapMs)} plus tard`)
    if (own) return isSameSpeaker ? `${later}, vous reprenez.` : `${later}, c'est à vous.`
    return isSameSpeaker ? `${later}, ${name} revient.` : `${later}, au tour de ${name}.`
  }

  if (message.important) {
    if (isSameSpeaker) return own ? "Et vous insistez, c'est important." : `${name} insiste, c'est important.`
    return own ? "Votre vocal important, maintenant." : `Attention, ${name} a marqué ce vocal comme important.`
  }

  if (isSameSpeaker) return null

  if (position === total && total > 2) return own ? "Et pour finir, vous." : `Et pour finir, ${name}.`

  return own
    ? pick(["À vous.", "Et maintenant, vous.", "Puis c'est vous."], position)
    : pick([`Au tour de ${name}.`, `Voici ${name}.`, `${name} prend la parole.`, `Et maintenant, ${name}.`], position)
}

/** Le mot de fin : « C'était tout pour le groupe Rando. Vous êtes à jour, à bientôt ! » */
export function podcastOutro(groupName: string) {
  return `C'était tout pour ${spokenGroup(groupName)}. Vous êtes à jour, à bientôt !`
}
