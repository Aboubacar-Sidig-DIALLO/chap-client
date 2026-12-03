import { ROUTES } from "@/features/auth/lib/routes"
import type { UnheardVoice } from "../types"

/** Qui parle, et où : « Léa · Rando » dans un groupe, « Léa » entre amis. */
export function announce(voice: UnheardVoice) {
  return voice.groupName ? `${voice.author.name} · ${voice.groupName}` : voice.author.name
}

/** Ce qu'on sait du vocal à annoncer : lui, celui d'avant, et sa place dans la file. */
export interface AnnounceContext {
  voice: UnheardVoice
  /** Le vocal précédent de la file ; `null` pour le premier. */
  previous: UnheardVoice | null
  /** Sa place (à partir de 1) et la taille de la file. */
  position: number
  total: number
}

/** Les mots qui enchaînent, en alternance : on ne dit pas trois fois « ensuite ». */
const TRANSITIONS = ["Ensuite", "Puis", "Maintenant"]

/** À l'oral, on dit le prénom : « Léa », pas « Léa Martin ». */
function firstName(voice: UnheardVoice) {
  return voice.author.name.trim().split(/\s+/)[0] || voice.author.name
}

function isSameConversation(a: UnheardVoice, b: UnheardVoice) {
  return conversationHref(a) === conversationHref(b)
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * Ce que la file dit avant un vocal, comme le ferait quelqu'un qui présente,
 * plutôt qu'une liste de noms. Un groupe est toujours dit comme tel (« le
 * groupe Rando ») : on ne le confond pas avec une personne.
 * - « 7 vocaux en attente. On commence avec Léa, dans le groupe Rando. »
 * - « Tom, toujours dans le groupe Rando. » (même groupe que le précédent)
 * - « Encore Léa. » (même personne, même conversation)
 * - « Ensuite, Sami. » / « Puis… » / « Maintenant… »
 * - « Et pour finir, un vocal important de Léa, dans le groupe Rando. »
 */
export function spokenAnnouncement({ voice, previous, position, total }: AnnounceContext) {
  const name = firstName(voice)
  const who = voice.important ? `un vocal important de ${name}` : name
  const group = voice.groupName ? `le groupe ${voice.groupName}` : null
  const where = group ? `, dans ${group}` : ""

  if (!previous) {
    return total === 1
      ? `Un vocal${voice.important ? " important" : ""} de ${name}${where}.`
      : `${total} vocaux en attente. On commence avec ${who}${where}.`
  }
  if (isSameConversation(previous, voice)) {
    if (previous.author.id === voice.author.id) {
      return voice.important ? `Encore ${name}, et c'est important.` : `Encore ${name}.`
    }
    if (group) return `${capitalize(who)}, toujours dans ${group}.`
  }
  if (position === total) return `Et pour finir, ${who}${where}.`
  return `${TRANSITIONS[position % TRANSITIONS.length]}, ${who}${where}.`
}

/** Dit à la fin de la file, quand tout a été écouté. */
export const SPOKEN_END = "Et voilà, vous êtes à jour."

/** « Écouter le vocal en attente », « Écouter les 7 vocaux en attente ». */
export function listenAllLabel(count: number) {
  return count === 1 ? "Écouter le vocal en attente" : `Écouter les ${count} vocaux en attente`
}

/**
 * D'où viennent les vocaux, en quelques mots : « De Léa », « De Léa et
 * Rando », « De Léa, Rando et 2 autres ». Un groupe compte pour un.
 */
export function sourcesLabel(voices: readonly UnheardVoice[]) {
  const names = [
    ...new Set(voices.map((voice) => voice.groupName ?? voice.author.name.split(" ")[0])),
  ]
  if (names.length <= 1) return `De ${names[0] ?? "vos amis"}`
  if (names.length === 2) return `De ${names[0]} et ${names[1]}`
  const rest = names.length - 2
  return `De ${names[0]}, ${names[1]} et ${rest} autre${rest > 1 ? "s" : ""}`
}

/** La conversation d'où vient le vocal. */
export function conversationHref({ conversation }: UnheardVoice) {
  return conversation.type === "direct" ? ROUTES.friend(conversation.userId) : ROUTES.group(conversation.groupId)
}
