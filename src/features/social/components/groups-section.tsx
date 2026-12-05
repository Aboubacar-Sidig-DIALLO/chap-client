"use client"

import { UserGroupIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { useNow } from "../hooks/use-now"
import { conversationKey, type GroupSummary, type NewGroupInput, type PublicUser } from "../types"
import { CreateGroupDialog, type DialogState } from "./create-group-dialog"
import { GroupRow } from "./group-row"
import { AllPinnedNote } from "./pinned-section"
import { Section, SectionEmpty, SectionList } from "./section"

interface GroupsSectionProps {
  currentUserId: string
  groups: GroupSummary[]
  friends: PublicUser[]
  onCreate: (input: NewGroupInput) => Promise<unknown>
  /** Messages non lus reçus d'une conversation (voir `conversationKey`). */
  unreadCount: (key: string) => number
  /** Un message non lu du groupe vous mentionne. */
  hasUnreadMention: (key: string) => boolean
  /** Conversation ouverte à l'écran (voir `conversationKey`). */
  activeKey: string | null
  /** Ouvre la fiche d'un groupe. */
  onOpenInfo: (groupId: string) => void
  createGroupDialog: DialogState
}

/** Les groupes, hors ceux épinglés en haut de l'accueil (ils y sont déjà). */
export function GroupsSection({
  currentUserId,
  groups,
  friends,
  onCreate,
  unreadCount,
  hasUnreadMention,
  activeKey,
  onOpenInfo,
  createGroupDialog,
}: GroupsSectionProps) {
  // Une sourdine de 8 h s'achève d'elle-même : la cloche barrée disparaît à l'heure.
  const now = useNow()
  const unpinned = groups.filter((group) => !group.pinnedAt)
  const view = groups.length === 0 ? "empty" : unpinned.length === 0 ? "all-pinned" : "list"

  return (
    <Section
      title="Groupes"
      icon={UserGroupIcon}
      count={groups.length}
      action={
        // Mode simplifié : on est invité dans les groupes, on ne les crée pas (le proche s'en charge).
        <span className="contents simple:hidden">
          <CreateGroupDialog {...createGroupDialog} friends={friends} onCreate={onCreate} />
        </span>
      }
    >
      {/* Premier groupe, dernier groupe quitté : la liste et l'invitation se fondent l'une dans l'autre. */}
      <AutoHeight>
        <Swap swapKey={view}>
          {view === "empty" ? (
            <SectionEmpty
              icon={<HugeiconsIcon icon={UserGroupIcon} strokeWidth={2} />}
              title="Aucun groupe"
              description="Réunissez des personnes dans un groupe — amies ou non : la famille, les collègues, l'équipe du dimanche…"
            />
          ) : view === "all-pinned" ? (
            <AllPinnedNote>Vos groupes sont tous épinglés, en haut</AllPinnedNote>
          ) : (
            <SectionList>
              {unpinned.map((group) => {
                const key = conversationKey({ type: "group", groupId: group.id })
                return (
                  <GroupRow
                    key={group.id}
                    group={group}
                    currentUserId={currentUserId}
                    now={now}
                    isActive={key === activeKey}
                    unreadCount={unreadCount(key)}
                    hasUnreadMention={hasUnreadMention(key)}
                    onOpenInfo={() => onOpenInfo(group.id)}
                  />
                )
              })}
            </SectionList>
          )}
        </Swap>
      </AutoHeight>
    </Section>
  )
}
