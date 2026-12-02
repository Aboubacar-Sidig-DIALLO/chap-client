import type { PublicUser } from "@/features/social/types"
import type { ChatUser } from "../types"

/**
 * Mentions dans un groupe : « @Ab » propose les membres dont le nom commence
 * ainsi (Aboubacar, Abou, Abdoulaye…), et « @Nom » interpelle le membre
 * choisi. Fonctions pures, sans état : la saisie et l'affichage s'en servent.
 */

/** Lettre, chiffre ou « _ » : ce qui prolonge un mot (et donc un nom). */
const WORD_CHAR = /[\p{L}\p{N}_]/u

/** Au-delà, ce qui suit « @ » n'est plus un nom en cours de saisie. */
const MAX_QUERY_LENGTH = 40

/** Ce qui est tapé après « @ », juste avant le curseur. */
export interface MentionQuery {
  /** Position du « @ ». */
  start: number
  /** Position du curseur (fin de la saisie à remplacer). */
  end: number
  /** Le texte tapé après « @ » (peut être vide). */
  text: string
}

/**
 * La mention en cours de saisie au curseur, s'il y en a une : un « @ » en
 * début de mot (pas celui d'une adresse e-mail), suivi de quelques mots sur
 * la même ligne. `null` sinon.
 */
export function findMentionQuery(value: string, caret: number): MentionQuery | null {
  if (caret <= 0) return null
  const start = value.lastIndexOf("@", caret - 1)
  if (start === -1 || caret - start - 1 > MAX_QUERY_LENGTH) return null

  const text = value.slice(start + 1, caret)
  if (text.includes("\n") || text.startsWith(" ") || text.includes("@")) return null
  const before = value[start - 1]
  if (before !== undefined && WORD_CHAR.test(before)) return null
  return { start, end: caret, text }
}

/** Sans accents ni majuscules, caractère par caractère : « Élodie » → « elodie ». */
function fold(text: string): string {
  return Array.from(text, (char) => {
    const folded = char.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    // Une seule lettre par caractère : les positions restent celles du nom d'origine.
    return folded.length === 1 ? folded : char.toLowerCase()
  }).join("")
}

export interface MentionSuggestion {
  member: PublicUser
  /** La partie du nom qui correspond à la saisie, à mettre en valeur. */
  match: { start: number; end: number } | null
}

/**
 * Les membres à proposer pour `query`, sans tenir compte des accents ni des
 * majuscules : d'abord ceux dont le nom commence ainsi, puis ceux dont un
 * autre mot commence ainsi (« @dia » trouve Aboubacar Diallo) ; par ordre
 * alphabétique à l'intérieur de chaque groupe. Saisie vide : tout le monde.
 */
export function suggestMembers(members: readonly PublicUser[], query: string): MentionSuggestion[] {
  const needle = fold(query)
  const ranked: { suggestion: MentionSuggestion; rank: number }[] = []

  for (const member of members) {
    const name = fold(member.name)
    if (!needle) {
      ranked.push({ suggestion: { member, match: null }, rank: 0 })
      continue
    }
    const index = name.startsWith(needle) ? 0 : wordStartIndex(name, needle)
    if (index === -1) continue
    ranked.push({
      suggestion: { member, match: { start: index, end: index + needle.length } },
      rank: index === 0 ? 0 : 1,
    })
  }

  return ranked
    .sort((a, b) => a.rank - b.rank || a.suggestion.member.name.localeCompare(b.suggestion.member.name, "fr"))
    .map(({ suggestion }) => suggestion)
}

/** Où commence, dans `name`, un mot qui commence par `needle` (hors premier mot) ; -1 sinon. */
function wordStartIndex(name: string, needle: string): number {
  for (let index = name.indexOf(needle, 1); index !== -1; index = name.indexOf(needle, index + 1)) {
    if (!WORD_CHAR.test(name[index - 1])) return index
  }
  return -1
}

/**
 * Remplace la saisie en cours par « @Nom » suivi d'une espace (sauf s'il y en
 * a déjà une), et dit où placer le curseur : juste après.
 */
export function insertMention(value: string, query: MentionQuery, name: string): { value: string; caret: number } {
  const after = value.slice(query.end)
  const mention = `@${name}${after.startsWith(" ") ? "" : " "}`
  return {
    value: value.slice(0, query.start) + mention + after,
    caret: query.start + mention.length + (after.startsWith(" ") ? 1 : 0),
  }
}

/** Une mention écrite dans un texte. */
export interface MentionRange {
  start: number
  end: number
  name: string
}

/**
 * Les mentions écrites dans `content` parmi `names` : chaque « @ » en début
 * de mot, suivi d'un nom entier (« @Abou » n'est pas « @Aboubacar ») ; à une
 * même place, le nom le plus long l'emporte (« @Abou Bakr » plutôt que
 * « @Abou »). Même règle que le serveur (`sse/src/chat/mentions.ts`).
 */
export function findMentions(content: string, names: readonly string[]): MentionRange[] {
  const candidates = [...new Set(names)].filter(Boolean).sort((a, b) => b.length - a.length)
  const ranges: MentionRange[] = []
  if (candidates.length === 0) return ranges

  for (let index = 0; index < content.length; index++) {
    if (content[index] !== "@") continue
    const before = content[index - 1]
    if (before !== undefined && WORD_CHAR.test(before)) continue

    const name = candidates.find((candidate) => {
      if (!content.startsWith(candidate, index + 1)) return false
      const after = content[index + 1 + candidate.length]
      return after === undefined || !WORD_CHAR.test(after)
    })
    if (!name) continue
    const end = index + 1 + name.length
    ranges.push({ start: index, end, name })
    index = end - 1
  }
  return ranges
}

/** Les membres (parmi `members`) mentionnés dans `content`, chacun une fois. */
export function mentionedMembers(content: string, members: readonly PublicUser[]): ChatUser[] {
  const names = new Set(findMentions(content, members.map((member) => member.name)).map((range) => range.name))
  return members.filter((member) => names.has(member.name)).map(({ id, name }) => ({ id, name }))
}

/** Un morceau de texte, ou une mention et le membre qu'elle désigne. */
export type MessageSegment = { type: "text"; text: string } | { type: "mention"; text: string; user: ChatUser }

/** Découpe le texte d'un message en morceaux, autour de ses mentions (vérifiées par le serveur). */
export function segmentMentions(content: string, mentions: readonly ChatUser[] = []): MessageSegment[] {
  const byName = new Map(mentions.map((user) => [user.name, user]))
  const segments: MessageSegment[] = []
  let cursor = 0

  for (const range of findMentions(content, [...byName.keys()])) {
    if (range.start > cursor) segments.push({ type: "text", text: content.slice(cursor, range.start) })
    segments.push({ type: "mention", text: content.slice(range.start, range.end), user: byName.get(range.name)! })
    cursor = range.end
  }
  if (cursor < content.length) segments.push({ type: "text", text: content.slice(cursor) })
  return segments
}

/** Vrai si ce message mentionne `userId`. */
export function isMentioned(message: { mentions?: ChatUser[] }, userId: string): boolean {
  return message.mentions?.some((user) => user.id === userId) ?? false
}
