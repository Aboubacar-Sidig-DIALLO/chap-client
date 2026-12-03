"use client"

import { useState } from "react"
import { InformationCircleIcon, LockIcon, UserGroupIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { ROUTES } from "@/features/auth/lib/routes"
import { cn } from "@/lib/utils"
import { conversationKey, type GroupSummary, type NewGroupInput, type PublicUser } from "../types"
import { CreateGroupDialog, type DialogState } from "./create-group-dialog"
import { GroupAvatar } from "./group-avatar"
import { GroupInfoDialog } from "./group-info/group-info-dialog"
import { useNow } from "../hooks/use-now"
import { isMuted } from "../lib/group-mute"
import { LifetimeCountdown } from "./lifetime-countdown"
import { ScheduledCallLabel } from "./scheduled-call-label"
import { ListRow, REVEAL_ON_HOVER } from "./list-row"
import { JoinCallLink, OngoingCallLabel } from "./ongoing-call"
import { Section, SectionEmpty, SectionList } from "./section"

/**
 * « Vous et Léa », « Vous, Léa et Tom », « Vous, Léa, Tom et 3 autres ».
 * Seul·e dans le groupe, on rappelle les invitations qui attendent une réponse.
 */
function membersLabel(others: PublicUser[], pendingCount: number) {
  const names = others.map((member) => member.name.split(" ")[0])
  if (names.length === 0 && pendingCount > 0) {
    return `Vous seul·e · ${pendingCount} invitation${pendingCount > 1 ? "s" : ""} en attente`
  }
  if (names.length === 0) return "Vous seul·e"
  if (names.length === 1) return `Vous et ${names[0]}`
  if (names.length === 2) return `Vous, ${names[0]} et ${names[1]}`
  const rest = names.length - 2
  return `Vous, ${names[0]}, ${names[1]} et ${rest} autre${rest > 1 ? "s" : ""}`
}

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
  createGroupDialog: DialogState
}

export function GroupsSection({
  currentUserId,
  groups,
  friends,
  onCreate,
  unreadCount,
  hasUnreadMention,
  activeKey,
  createGroupDialog,
}: GroupsSectionProps) {
  /** Groupe de la fiche, gardé à la fermeture pour qu'elle s'efface en douceur. */
  const [infoGroupId, setInfoGroupId] = useState<string | null>(null)
  const [isInfoOpen, setIsInfoOpen] = useState(false)
  // Une sourdine de 8 h s'achève d'elle-même : la cloche barrée disparaît à l'heure.
  const now = useNow()

  return (
    <>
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
      <Swap swapKey={groups.length === 0 ? "empty" : "list"}>
      {groups.length === 0 ? (
        <SectionEmpty
          icon={<HugeiconsIcon icon={UserGroupIcon} strokeWidth={2} />}
          title="Aucun groupe"
          description="Réunissez vos amis dans un groupe : la famille, les collègues, l'équipe du dimanche…"
        />
      ) : (
        <SectionList>
          {groups.map((group) => {
            const others = group.members.filter((member) => member.id !== currentUserId)
            // Un appel en cours se voit (et se rejoint) d'ici, sans entrer dans le groupe ;
            // pas par qui en a été retiré : seuls le propriétaire ou un admin peuvent l'y rajouter.
            const canJoinCall =
              group.call &&
              !group.call.removedBy &&
              !group.call.participants.some((user) => user.id === currentUserId)
            const key = conversationKey({ type: "group", groupId: group.id })
            const requests = group.joinRequests.length
            return (
              <ListRow
                key={group.id}
                href={ROUTES.group(group.id)}
                isActive={key === activeKey}
                title={group.name}
                leading={<GroupAvatar group={group} />}
                description={
                  group.call ? (
                    <OngoingCallLabel call={group.call} />
                  ) : group.lockedAt ? (
                    <span className="flex items-center gap-1">
                      <HugeiconsIcon icon={LockIcon} size={13} strokeWidth={2} aria-hidden />
                      Verrouillé
                    </span>
                  ) : group.scheduledCall ? (
                    // Un appel prévu : le temps qui reste avant qu'il sonne.
                    <ScheduledCallLabel at={group.scheduledCall.at} title={group.scheduledCall.title} />
                  ) : requests > 0 ? (
                    // Propriétaire ou administrateur : une réponse est attendue.
                    <span className="font-medium text-voice">
                      {requests} {requests > 1 ? "demandes" : "demande"} pour rejoindre
                    </span>
                  ) : group.expiresAt ? (
                    // Éphémère : le temps qui lui reste, avant ses membres.
                    <span className="flex min-w-0 items-center gap-1.5">
                      <LifetimeCountdown expiresAt={group.expiresAt} />
                      <span className="truncate">{membersLabel(others, group.pendingInvitations.length)}</span>
                    </span>
                  ) : (
                    membersLabel(others, group.pendingInvitations.length)
                  )
                }
                unreadCount={unreadCount(key)}
                hasUnreadMention={hasUnreadMention(key)}
                isMuted={isMuted(group.mute, now)}
                actions={
                  <>
                    {canJoinCall && (
                      <JoinCallLink href={ROUTES.group(group.id)} label={`Rejoindre l'appel du groupe ${group.name}`} />
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Infos du groupe ${group.name}`}
                      onClick={() => {
                        setInfoGroupId(group.id)
                        setIsInfoOpen(true)
                      }}
                      // Des demandes attendent : la fiche, où y répondre, reste en vue (même en mode simplifié).
                      className={cn(
                        "size-10 sm:size-8",
                        requests > 0 ? "text-voice" : `text-muted-foreground ${REVEAL_ON_HOVER} simple:hidden`
                      )}
                    >
                      <HugeiconsIcon icon={InformationCircleIcon} size={18} strokeWidth={2} />
                    </Button>
                  </>
                }
              />
            )
          })}
        </SectionList>
      )}
      </Swap>
      </AutoHeight>
    </Section>
    {infoGroupId && (
      <GroupInfoDialog
        groupId={infoGroupId}
        currentUserId={currentUserId}
        open={isInfoOpen}
        onOpenChange={setIsInfoOpen}
      />
    )}
    </>
  )
}
