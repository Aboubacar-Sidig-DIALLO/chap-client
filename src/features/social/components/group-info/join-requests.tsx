"use client"

import { useState } from "react"
import { Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatedItem, AnimatedItems } from "@/components/motion/animated-list"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { useNow } from "../../hooks/use-now"
import { formatInvitedAgo } from "../../lib/invitations"
import type { GroupJoinRequest } from "../../types"
import { toAvatarUser, type RunAction } from "./shared"

interface JoinRequestsProps {
  requests: GroupJoinRequest[]
  /** Groupe verrouillé : personne n'y entre, les demandes attendent. */
  isLocked: boolean
  run: RunAction
  onAccept: (userId: string) => Promise<void>
  onDecline: (userId: string) => Promise<void>
}

/**
 * Ceux qui demandent à rejoindre le groupe (propriétaire et administrateurs),
 * en tête de fiche : une réponse est attendue. Refuser ne prévient personne.
 */
export function JoinRequests({ requests, isLocked, run, onAccept, onDecline }: JoinRequestsProps) {
  const now = useNow()
  const [busy, setBusy] = useState<{ userId: string; action: "accept" | "decline" } | null>(null)

  async function answer(userId: string, action: "accept" | "decline") {
    if (busy) return
    setBusy({ userId, action })
    await run(() => (action === "accept" ? onAccept(userId) : onDecline(userId)))
    setBusy(null)
  }

  if (requests.length === 0) return null

  return (
    <section aria-labelledby="group-join-requests" className="flex flex-col gap-1.5">
      <h3 id="group-join-requests" className="px-1 text-sm font-medium">
        Demandes pour rejoindre <span className="text-muted-foreground tabular-nums">· {requests.length}</span>
      </h3>
      <ul className="-mx-2">
        <AnimatedItems>
          {requests.map(({ user, createdAt }) => {
            const isBusy = busy?.userId === user.id
            return (
              <AnimatedItem key={user.id}>
                <div className="flex min-h-14 items-center gap-3 rounded-2xl px-2">
                  <UserAvatar user={toAvatarUser(user)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{user.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      Demande {formatInvitedAgo(createdAt, now)}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => void answer(user.id, "decline")}
                    disabled={busy !== null}
                    aria-label={`Refuser la demande de ${user.name}`}
                    className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
                  >
                    {isBusy && busy.action === "decline" ? (
                      <Spinner />
                    ) : (
                      <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
                    )}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void answer(user.id, "accept")}
                    disabled={busy !== null || isLocked}
                    title={isLocked ? "Déverrouillez le groupe pour l'accepter" : undefined}
                    aria-label={`Accepter ${user.name} dans le groupe`}
                    className="h-9 shrink-0 px-3.5"
                  >
                    {isBusy && busy.action === "accept" ? (
                      <Spinner />
                    ) : (
                      <HugeiconsIcon icon={Tick02Icon} strokeWidth={2} data-icon="inline-start" />
                    )}
                    Accepter
                  </Button>
                </div>
              </AnimatedItem>
            )
          })}
        </AnimatedItems>
      </ul>
    </section>
  )
}
