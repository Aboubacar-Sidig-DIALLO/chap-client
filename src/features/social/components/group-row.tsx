"use client"

import { InformationCircleIcon, LockIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { ROUTES } from "@/features/auth/lib/routes"
import { cn } from "@/lib/utils"
import { VoiceDraftBadge } from "@/features/chat/components/voice-draft-badge"
import { useHasVoiceDraft } from "@/features/chat/lib/voice-drafts"
import { isMuted } from "../lib/group-mute"
import { conversationKey, type GroupSummary, type PublicUser } from "../types"
import { GroupAvatar } from "./group-avatar"
import { LifetimeCountdown } from "./lifetime-countdown"
import { ListRow, REVEAL_ON_HOVER } from "./list-row"
import { JoinCallLink, OngoingCallLabel } from "./ongoing-call"
import { ScheduledCallLabel } from "./scheduled-call-label"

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

interface GroupRowProps {
  group: GroupSummary
  currentUserId: string
  /** Heure de référence (une sourdine de 8 h s'achève d'elle-même). */
  now: number
  isActive: boolean
  unreadCount: number
  hasUnreadMention: boolean
  /** Ouvre la fiche du groupe (infos, réglages, épingle). */
  onOpenInfo: () => void
}

/**
 * Un groupe : ce qui s'y passe (appel, verrou, appel prévu, demandes, temps
 * qui lui reste), sinon ses membres ; la conversation en un clic.
 */
export function GroupRow({
  group,
  currentUserId,
  now,
  isActive,
  unreadCount,
  hasUnreadMention,
  onOpenInfo,
}: GroupRowProps) {
  const others = group.members.filter((member) => member.id !== currentUserId)
  // Un appel en cours se voit (et se rejoint) d'ici, sans entrer dans le groupe ;
  // pas par qui en a été retiré : seuls le propriétaire ou un admin peuvent l'y rajouter.
  const canJoinCall =
    group.call && !group.call.removedBy && !group.call.participants.some((user) => user.id === currentUserId)
  const requests = group.joinRequests.length
  const hasVoiceDraft = useHasVoiceDraft(conversationKey({ type: "group", groupId: group.id }))

  return (
    <ListRow
      href={ROUTES.group(group.id)}
      isActive={isActive}
      title={group.name}
      leading={<GroupAvatar group={group} />}
      description={
        group.call ? (
          <OngoingCallLabel call={group.call} />
        ) : hasVoiceDraft ? (
          // Un vocal attend ici, gardé en quittant la réécoute : on sait où le retrouver.
          <VoiceDraftBadge />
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
      unreadCount={unreadCount}
      hasUnreadMention={hasUnreadMention}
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
            onClick={onOpenInfo}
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
}
