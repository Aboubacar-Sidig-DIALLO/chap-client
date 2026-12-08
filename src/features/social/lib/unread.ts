import { conversationKey, type UnreadConversation } from "../types"

/**
 * Messages non lus de chaque conversation : ceux que le serveur sait non vus
 * (même reçus pendant l'absence), puis ceux qui arrivent en direct. On garde les
 * messages eux-mêmes (et non un simple nombre) : un message retiré, supprimé
 * ou expiré est décompté exactement, sans doublon ni total négatif.
 *
 * Fonctions pures : elles renvoient le même objet quand rien ne change (pas de
 * rendu inutile).
 */

export interface UnreadMessage {
  id: string
  /** Horodatage (ms) auquel le message disparaît, partout. */
  expiresAt: number
  /** Il vous mentionne : la conversation l'annonce d'un « @ ». */
  mentioned?: boolean
}

/** Par conversation (voir `conversationKey`). */
export type UnreadByConversation = Readonly<Record<string, readonly UnreadMessage[]>>

/**
 * Les non-lus tels que les connaît le serveur, qui fait foi : ce qui a été lu
 * ailleurs (autre onglet, autre appareil) disparaît.
 */
export function fromServer(conversations: readonly UnreadConversation[]): UnreadByConversation {
  return Object.fromEntries(
    conversations.map(({ conversation, messages }) => [
      conversationKey(conversation),
      messages.map((message) => ({
        id: message.id,
        expiresAt: Date.parse(message.expiresAt),
        ...(message.mentioned && { mentioned: true }),
      })),
    ])
  )
}

export function countUnread(unread: UnreadByConversation, key: string) {
  return unread[key]?.length ?? 0
}

/** Vrai si un message non lu de la conversation vous mentionne. */
export function hasUnreadMention(unread: UnreadByConversation, key: string) {
  return unread[key]?.some((message) => message.mentioned) ?? false
}

/** Ajoute un message non lu (ignoré s'il est déjà compté). */
export function addUnread(
  unread: UnreadByConversation,
  key: string,
  message: UnreadMessage
): UnreadByConversation {
  const messages = unread[key] ?? []
  if (messages.some((item) => item.id === message.id)) return unread
  return { ...unread, [key]: [...messages, message] }
}

/** Retire un message (retiré par son auteur ou supprimé) ; sans effet s'il n'était pas compté. */
export function removeUnread(
  unread: UnreadByConversation,
  key: string,
  messageId: string
): UnreadByConversation {
  const messages = unread[key]
  if (!messages?.some((item) => item.id === messageId)) return unread
  return { ...unread, [key]: messages.filter((item) => item.id !== messageId) }
}

/** Retire des messages vus (sur un autre écran) ; sans effet sur ceux qui n'étaient pas comptés. */
export function removeUnreadMany(
  unread: UnreadByConversation,
  key: string,
  messageIds: readonly string[]
): UnreadByConversation {
  const messages = unread[key]
  const seen = new Set(messageIds)
  if (!messages?.some((item) => seen.has(item.id))) return unread
  return { ...unread, [key]: messages.filter((item) => !seen.has(item.id)) }
}

/** La conversation est ouverte : tout y est lu. */
export function clearUnread(unread: UnreadByConversation, key: string): UnreadByConversation {
  if (!unread[key]?.length) return unread
  return { ...unread, [key]: [] }
}

/** Oublie les messages expirés : ils ont disparu de la conversation. */
export function withoutExpired(unread: UnreadByConversation, now: number): UnreadByConversation {
  let changed = false
  const next: Record<string, readonly UnreadMessage[]> = {}
  for (const [key, messages] of Object.entries(unread)) {
    const kept = messages.filter((message) => message.expiresAt > now)
    if (kept.length !== messages.length) changed = true
    next[key] = kept
  }
  return changed ? next : unread
}
