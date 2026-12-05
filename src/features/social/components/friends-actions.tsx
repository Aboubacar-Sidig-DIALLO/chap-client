"use client"

import { BroadcastDialog } from "@/features/broadcast/components/broadcast-dialog"
import { MultiCallDialog } from "@/features/call-invitees/components/multi-call-dialog"
import type { PublicUser } from "../types"
import { InviteButton } from "./invite-button"

interface FriendsActionsProps {
  /** Amis joignables (non bloqués) : l’appel à plusieurs et l’annonce dès deux. */
  reachable: PublicUser[]
}

/**
 * Actions du bandeau Amis : appeler à plusieurs, annoncer, inviter.
 * Mobile : libellés visibles. Desktop : icônes, pastille de titre au survol.
 */
export function FriendsActions({ reachable }: FriendsActionsProps) {
  const canReachMany = reachable.length >= 2

  return (
    <div
      role="toolbar"
      aria-label="Actions amis"
      className="flex shrink-0 items-center gap-0.5"
    >
      {canReachMany && (
        <span className="contents simple:hidden">
          <MultiCallDialog friends={reachable} />
          <BroadcastDialog friends={reachable} />
        </span>
      )}
      <InviteButton toolbar />
    </div>
  )
}
