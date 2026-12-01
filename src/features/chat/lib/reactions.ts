import type { ChatMessage, ChatUser, Reaction } from "../types"
import { MAX_MOMENT_REACTIONS, type ReactionEmoji } from "./config"

/**
 * Règles des réactions, mêmes que le serveur (`sse/src/chat/reactions.ts`) :
 * - seuls les destinataires réagissent : jamais l'auteur, sur son propre message ;
 * - sur tout le message, une réaction par participant (une autre la remplace) ;
 * - sur un vocal, autant de moments que l'on veut (jusqu'à
 *   `MAX_MOMENT_REACTIONS`), une réaction par moment.
 * Les deux coexistent : réagir à un passage ne retire pas la réaction au message.
 */

/** `userId` peut-il réagir à ce message ? Pas à un message supprimé, ni au sien. */
export function canReact(message: ChatMessage, userId: string) {
  return !message.deletedBy && message.author.id !== userId
}

/** La réaction de `userId` à cette place : tout le message, ou ce moment-là. */
export function findReaction(reactions: Reaction[], userId: string, atMs?: number) {
  return reactions.find((item) => item.user.id === userId && item.atMs === atMs)
}

/** Peut-il encore réagir à un nouveau moment de ce vocal ? */
export function canAddMoment(reactions: Reaction[], userId: string) {
  const moments = reactions.filter((item) => item.user.id === userId && item.atMs !== undefined)
  return moments.length < MAX_MOMENT_REACTIONS
}

/**
 * Pose, remplace ou retire (`null`) la réaction de `user` à cette place.
 * Retourne les réactions à jour, ou `null` si rien ne change.
 */
export function applyReaction(
  reactions: Reaction[],
  user: ChatUser,
  emoji: ReactionEmoji | null,
  atMs?: number
): Reaction[] | null {
  const current = findReaction(reactions, user.id, atMs)
  if (emoji === null) return current ? reactions.filter((item) => item !== current) : null
  if (current?.emoji === emoji) return null

  const next: Reaction = { user, emoji, ...(atMs !== undefined && { atMs }) }
  if (current) return reactions.map((item) => (item === current ? next : item))
  if (atMs !== undefined && !canAddMoment(reactions, user.id)) return null
  return [...reactions, next]
}
