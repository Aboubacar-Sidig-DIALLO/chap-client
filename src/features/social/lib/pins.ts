import type { Friend, GroupSummary } from "../types"

/**
 * Conversations épinglées — la même limite côté serveur
 * (`sse/src/social/pins.ts`), qui la fait respecter.
 *
 * Quelques amis ou groupes préférés restent en haut de l'accueil. On épingle
 * une conversation, jamais un message : les messages, eux, continuent de
 * disparaître. Un choix personnel : l'autre n'en sait rien.
 */

/** Au-delà, ce ne sont plus des préférées : l'accueil perdrait sa clarté. */
export const MAX_PINNED_CONVERSATIONS = 3

/** Une conversation épinglée : un ami ou un groupe. */
export type PinnedConversation = { type: "direct"; friend: Friend } | { type: "group"; group: GroupSummary }

/** Les conversations épinglées, dans l'ordre où on les a épinglées : chacune garde sa place. */
export function pinnedConversations(friends: Friend[], groups: GroupSummary[]): PinnedConversation[] {
  const pinned = [
    ...friends.flatMap((friend) =>
      friend.pinnedAt ? [{ at: friend.pinnedAt, item: { type: "direct" as const, friend } }] : []
    ),
    ...groups.flatMap((group) =>
      group.pinnedAt ? [{ at: group.pinnedAt, item: { type: "group" as const, group } }] : []
    ),
  ]
  return pinned.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).map(({ item }) => item)
}

/** L'épingle d'une conversation, telle qu'un menu ou un réglage la propose. */
export interface PinControl {
  isPinned: boolean
  /** Il reste une place parmi les épingles (désépingler, lui, est toujours possible). */
  canPin: boolean
  onChange: (pinned: boolean) => void
}

/** Pourquoi on ne peut plus épingler : la limite est atteinte. */
export const PIN_LIMIT_HINT = `${MAX_PINNED_CONVERSATIONS} épingles au maximum : retirez-en une d'abord`
