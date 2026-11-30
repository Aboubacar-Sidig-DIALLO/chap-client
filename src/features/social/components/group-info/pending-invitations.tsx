"use client"

import { useState } from "react"
import { Cancel01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatedItem, AnimatedItems } from "@/components/motion/animated-list"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { useNow } from "../../hooks/use-now"
import { firstNameOf, formatInvitedAgo } from "../../lib/invitations"
import type { PendingGroupInvitation } from "../../types"
import { toAvatarUser, type RunAction } from "./shared"

interface PendingInvitationsProps {
  invitations: PendingGroupInvitation[]
  /** Propriétaire ou administrateur : peut retirer une invitation. */
  canCancel: boolean
  run: RunAction
  onCancel: (userId: string) => Promise<void>
}

/** Ceux qui ont été invités et n'ont pas encore répondu. */
export function PendingInvitations({ invitations, canCancel, run, onCancel }: PendingInvitationsProps) {
  const now = useNow()
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  async function handleCancel(userId: string) {
    if (cancellingId) return
    setCancellingId(userId)
    await run(() => onCancel(userId))
    setCancellingId(null)
  }

  if (invitations.length === 0) return null

  return (
    <section aria-labelledby="group-pending-invitations" className="flex flex-col gap-1.5">
      <h3 id="group-pending-invitations" className="px-1 text-sm font-medium">
        Invitations en attente <span className="text-muted-foreground tabular-nums">· {invitations.length}</span>
      </h3>
      <ul className="-mx-2">
        <AnimatedItems>
          {invitations.map(({ user, invitedBy, createdAt }) => (
            <AnimatedItem key={user.id}>
              <div className="flex min-h-14 items-center gap-3 rounded-2xl px-2">
                <UserAvatar user={toAvatarUser(user)} className="opacity-70" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{user.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    Invité par {firstNameOf(invitedBy.name)} · {formatInvitedAgo(createdAt, now)}
                  </span>
                </span>
                {canCancel && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => void handleCancel(user.id)}
                    disabled={cancellingId !== null}
                    aria-label={`Annuler l'invitation de ${user.name}`}
                    className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
                  >
                    {cancellingId === user.id ? <Spinner /> : <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />}
                  </Button>
                )}
              </div>
            </AnimatedItem>
          ))}
        </AnimatedItems>
      </ul>
    </section>
  )
}
