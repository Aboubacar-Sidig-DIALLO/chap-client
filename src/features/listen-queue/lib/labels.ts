import { ROUTES } from "@/features/auth/lib/routes"
import { farewell, greeting, ofName, pick, spokenFirstName, spokenGroup } from "@/lib/spoken"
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
  now?: Date
}

function isSameConversation(a: UnheardVoice, b: UnheardVoice) {
  return conversationHref(a) === conversationHref(b)
}

/**
 * Ce que la file dit avant un vocal, comme le ferait quelqu'un qui présente,
 * plutôt qu'une liste de noms (voir `lib/spoken`) :
 * - « Bonjour ! 7 vocaux vous attendent. On commence avec Léa, dans le groupe Rando. »
 * - « Bonsoir ! Dans le groupe Rando, Léa vous a laissé un vocal. »
 * - « Léa continue. » / « Léa insiste, c'est important. » (même personne, même conversation)
 * - « Toujours dans le groupe Rando, au tour de Tom. » (même groupe que le précédent)
 * - « Direction le groupe Foot, avec Sami. » / « Passons à Inès. »
 * - « Et pour finir, Léa, dans le groupe Rando. »
 */
export function spokenAnnouncement({ voice, previous, position, total, now = new Date() }: AnnounceContext) {
  const name = spokenFirstName(voice.author.name)
  const group = voice.groupName ? spokenGroup(voice.groupName) : null
  const where = group ? `, dans ${group}` : ""

  // L'ouverture : on salue, on dit combien, et qui commence.
  if (!previous) {
    const hello = `${greeting(now)} !`
    if (total === 1) {
      const left = `${name} vous a laissé un vocal${voice.important ? " important" : ""}.`
      return group ? `${hello} Dans ${group}, ${left}` : `${hello} ${left}`
    }
    const who = voice.important ? `un vocal important ${ofName(name)}` : name
    return `${hello} ${total} vocaux vous attendent. On commence avec ${who}${where}.`
  }

  const isSamePlace = isSameConversation(previous, voice)

  // La même personne continue, au même endroit : quelques mots suffisent.
  if (isSamePlace && previous.author.id === voice.author.id) {
    if (voice.important) return `${name} insiste, c'est important.`
    return pick([`${name} continue.`, `Encore ${name}.`, `Toujours ${name}.`], position)
  }

  if (position === total) {
    const who = voice.important ? `un vocal important ${ofName(name)}` : name
    return `Et pour finir, ${who}${isSamePlace && group ? `, toujours dans ${group}` : where}.`
  }

  if (voice.important) return `Attention, ${name} a marqué ce vocal comme important${isSamePlace ? "" : where}.`

  // Une autre voix dans le même groupe.
  if (isSamePlace && group) {
    return pick(
      [`Toujours dans ${group}, au tour de ${name}.`, `Dans le même groupe, voici ${name}.`, `${name}, toujours dans ${group}.`],
      position
    )
  }

  // On change de conversation.
  if (group) {
    return pick([`Direction ${group}, avec ${name}.`, `Passons à ${group}. Voici ${name}.`, `Ensuite, ${name}, dans ${group}.`], position)
  }
  return pick([`Passons à ${name}.`, `Ensuite, un vocal ${ofName(name)}.`, `Et maintenant, ${name}.`], position)
}

/** Dit à la fin de la file, quand tout a été écouté : « Et voilà, vous êtes à jour. Bonne soirée ! » */
export function spokenEnd(now = new Date()) {
  return `Et voilà, vous êtes à jour. ${farewell(now)} !`
}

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
