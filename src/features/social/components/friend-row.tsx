"use client"

import { UserBlock01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ROUTES } from "@/features/auth/lib/routes"
import { VoiceDraftBadge } from "@/features/chat/components/voice-draft-badge"
import { useHasVoiceDraft } from "@/features/chat/lib/voice-drafts"
import { useFriendshipKeep } from "../hooks/use-friendship-keep"
import type { PinControl } from "../lib/pins"
import { formatPresence } from "../lib/presence"
import { conversationKey, type Friend } from "../types"
import { LifetimeCountdown } from "./lifetime-countdown"
import { REVEAL_ON_HOVER } from "./list-row"
import { FriendCallLabel, JoinCallLink } from "./ongoing-call"
import { PersonMenu } from "./person-menu"
import { PersonRow } from "./person-row"

interface FriendRowProps {
  friend: Friend
  currentUserId: string
  /** Heure de référence de « Hors ligne depuis 5 min ». */
  now: number
  isActive: boolean
  unreadCount: number
  onRemove: (userId: string) => Promise<unknown>
  /** Bloque l'ami (`true`) ou le débloque (`false`). */
  onSetBlocked: (userId: string, blocked: boolean) => Promise<unknown>
  /** L'épingler en haut de l'accueil, ou l'y retirer. */
  pin: PinControl
}

/**
 * Un ami : sa présence ou votre appel en cours, la conversation en un clic.
 * Un appel entre amis n'existe sans vous que s'il vous appelle : « Répondre ».
 */
export function FriendRow({
  friend,
  currentUserId,
  now,
  isActive,
  unreadCount,
  onRemove,
  onSetBlocked,
  pin,
}: FriendRowProps) {
  const isBlockedByMe = friend.blocking === "by-me"
  const isIncomingCall =
    friend.call !== null && !friend.call.participants.some((participant) => participant.id === currentUserId)
  const hasVoiceDraft = useHasVoiceDraft(conversationKey({ type: "direct", userId: friend.id }))
  const keep = useFriendshipKeep(friend.id)

  return (
    <PersonRow
      user={friend}
      href={ROUTES.friend(friend.id)}
      isActive={isActive}
      presence={friend.presence}
      description={
        // Bloqué par vous : c'est ce qui compte, plus que sa présence.
        isBlockedByMe ? (
          <span className="flex items-center gap-1 text-destructive">
            <HugeiconsIcon icon={UserBlock01Icon} size={13} strokeWidth={2} aria-hidden />
            Bloqué
          </span>
        ) : friend.call ? (
          <FriendCallLabel call={friend.call} isIncoming={isIncomingCall} />
        ) : hasVoiceDraft ? (
          // Un vocal attend ici, gardé en quittant la réécoute : on sait où le retrouver.
          <VoiceDraftBadge />
        ) : (
          <span className="flex min-w-0 items-center gap-2">
            <span className={friend.presence.online ? "text-emerald-600 dark:text-emerald-400" : undefined}>
              {formatPresence(friend.presence, now)}
            </span>
            {/* Ami tempo : le temps qu'il reste à ce lien, sauf s'il est gardé des deux côtés. */}
            {friend.expiresAt && <LifetimeCountdown expiresAt={friend.expiresAt} />}
          </span>
        )
      }
      unreadCount={unreadCount}
      actions={
        <>
          {isIncomingCall && (
            <JoinCallLink href={ROUTES.friend(friend.id)} label={`Répondre à l'appel de ${friend.name}`}>
              Répondre
            </JoinCallLink>
          )}
          <PersonMenu
            name={friend.name}
            isBlocked={isBlockedByMe}
            onRemoveFriend={() => void onRemove(friend.id)}
            onSetBlocked={(blocked) => void onSetBlocked(friend.id, blocked)}
            pin={pin}
            keep={friend.expiresAt ? { isKept: friend.isKept, onChange: (kept) => void keep.setKept(kept) } : undefined}
            // Mode simplifié : retirer ou bloquer se fait depuis la conversation, pas d'un geste égaré dans la liste.
            triggerClassName={`${REVEAL_ON_HOVER} simple:hidden`}
          />
        </>
      }
    />
  )
}
