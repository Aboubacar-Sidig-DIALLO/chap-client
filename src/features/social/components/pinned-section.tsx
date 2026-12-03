"use client"

import { PinIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useNow } from "../hooks/use-now"
import type { PinControl, PinnedConversation } from "../lib/pins"
import { conversationKey, type ConversationRef } from "../types"
import { FriendRow } from "./friend-row"
import { GroupRow } from "./group-row"
import { Section, SectionList } from "./section"

/** L'épingle d'une conversation (`pinnedAt` : la sienne, `null` sinon), prête pour un menu ou un réglage. */
export type PinOf = (target: ConversationRef, pinnedAt: string | null) => PinControl

interface PinnedSectionProps {
  conversations: PinnedConversation[]
  currentUserId: string
  /** Messages non lus reçus d'une conversation (voir `conversationKey`). */
  unreadCount: (key: string) => number
  /** Un message non lu du groupe vous mentionne. */
  hasUnreadMention: (key: string) => boolean
  /** Conversation ouverte à l'écran (voir `conversationKey`). */
  activeKey: string | null
  onRemove: (userId: string) => Promise<unknown>
  onSetBlocked: (userId: string, blocked: boolean) => Promise<unknown>
  /** Ouvre la fiche d'un groupe (où on le désépingle). */
  onOpenGroupInfo: (groupId: string) => void
  pinOf: PinOf
}

/**
 * Les conversations préférées en haut de l'accueil (3 amis, puis 3 groupes au plus) :
 * à portée de main, chacune à sa place d'épingle. Mêmes lignes que dans
 * leur section, qu'elles quittent le temps d'être épinglées.
 */
export function PinnedSection({
  conversations,
  currentUserId,
  unreadCount,
  hasUnreadMention,
  activeKey,
  onRemove,
  onSetBlocked,
  onOpenGroupInfo,
  pinOf,
}: PinnedSectionProps) {
  const now = useNow()

  return (
    <Section title="Épinglées" icon={PinIcon}>
      <SectionList>
        {conversations.map((conversation) => {
          if (conversation.type === "direct") {
            const { friend } = conversation
            const key = conversationKey({ type: "direct", userId: friend.id })
            return (
              <FriendRow
                key={key}
                friend={friend}
                currentUserId={currentUserId}
                now={now}
                isActive={key === activeKey}
                unreadCount={unreadCount(key)}
                onRemove={onRemove}
                onSetBlocked={onSetBlocked}
                pin={pinOf({ type: "direct", userId: friend.id }, friend.pinnedAt)}
              />
            )
          }
          const { group } = conversation
          const key = conversationKey({ type: "group", groupId: group.id })
          return (
            <GroupRow
              key={key}
              group={group}
              currentUserId={currentUserId}
              now={now}
              isActive={key === activeKey}
              unreadCount={unreadCount(key)}
              hasUnreadMention={hasUnreadMention(key)}
              onOpenInfo={() => onOpenGroupInfo(group.id)}
            />
          )
        })}
      </SectionList>
    </Section>
  )
}

/** À la place d'une liste dont tout est épinglé : on sait où sont passées ses lignes. */
export function AllPinnedNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center justify-center gap-2 rounded-3xl border border-dashed px-4 py-3 text-sm text-muted-foreground md:justify-start md:rounded-xl md:border-0 md:px-2 md:py-1.5 md:text-xs">
      <HugeiconsIcon icon={PinIcon} size={14} strokeWidth={2} aria-hidden className="shrink-0" />
      {children}
    </p>
  )
}
