import type { ConversationRef, Friend, GroupSummary } from "../types"

/**
 * Conversations épinglées — les mêmes limites côté serveur
 * (`sse/src/social/pins.ts`), qui les fait respecter.
 *
 * Ses amis et groupes préférés restent en haut de l'accueil. On épingle une
 * conversation, jamais un message : les messages, eux, continuent de
 * disparaître. Un choix personnel : l'autre n'en sait rien.
 */

/**
 * Au plus 3 amis et 3 groupes, comptés chacun de son côté : au-delà, ce ne
 * sont plus des préférés, et l'accueil perdrait sa clarté.
 */
export const MAX_PINNED: Record<ConversationRef["type"], number> = { direct: 3, group: 3 }

/** Pourquoi on ne peut plus en épingler : la limite de ce type est atteinte. */
export const PIN_LIMIT_HINTS: Record<ConversationRef["type"], string> = {
  direct: `${MAX_PINNED.direct} amis au maximum : désépinglez-en un d'abord`,
  group: `${MAX_PINNED.group} groupes au maximum : désépinglez-en un d'abord`,
}

/** Une conversation épinglée : un ami ou un groupe. */
export type PinnedConversation = { type: "direct"; friend: Friend } | { type: "group"; group: GroupSummary }

const byPinDate = (a: { pinnedAt: string | null }, b: { pinnedAt: string | null }) =>
  Date.parse(a.pinnedAt ?? "") - Date.parse(b.pinnedAt ?? "")

/**
 * Les conversations épinglées : les amis puis les groupes, comme les sections
 * de l'accueil, chacun dans l'ordre où on l'a épinglé (il garde sa place).
 */
export function pinnedConversations(friends: Friend[], groups: GroupSummary[]): PinnedConversation[] {
  return [
    ...friends
      .filter((friend) => friend.pinnedAt)
      .sort(byPinDate)
      .map((friend) => ({ type: "direct" as const, friend })),
    ...groups
      .filter((group) => group.pinnedAt)
      .sort(byPinDate)
      .map((group) => ({ type: "group" as const, group })),
  ]
}

/** Combien de conversations de chaque type sont épinglées. */
export function countPinned(conversations: PinnedConversation[]): Record<ConversationRef["type"], number> {
  const direct = conversations.filter((conversation) => conversation.type === "direct").length
  return { direct, group: conversations.length - direct }
}

/** L'épingle d'une conversation, telle qu'un menu ou un réglage la propose. */
export interface PinControl {
  isPinned: boolean
  /** Il reste une place parmi les épingles de ce type (désépingler, lui, est toujours possible). */
  canPin: boolean
  /** Pourquoi on ne peut pas l'épingler, quand `canPin` est faux. */
  limitHint: string
  onChange: (pinned: boolean) => void
}
