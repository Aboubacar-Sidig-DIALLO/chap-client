"use client"

import { HourglassIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { cn } from "@/lib/utils"
import type { FriendRequest, Relation } from "../types"
import { FriendNote } from "./friend-note"
import { RelationActions } from "./relation-actions"
import { RequestLabel } from "./request-label"

interface FriendRequestRowProps {
  user: FriendRequest
  relation: Extract<Relation, "incoming" | "outgoing">
  onAdd: () => Promise<unknown>
  onRemove: () => Promise<unknown>
}

/**
 * Une demande d'ami en attente. Sur desktop, une demande tempo devient une
 * petite carte lisible d'un coup d'oeil : identité, badge, date de fin et
 * actions nettes à droite.
 */
export function FriendRequestRow({
  user,
  relation,
  onAdd,
  onRemove,
}: FriendRequestRowProps) {
  const isTempo = user.expiresAt !== null
  const status = relation === "incoming" ? "Demande reçue" : "Demande envoyée"

  return (
    <div
      className={cn(
        "mx-2 my-1.5 rounded-2xl border bg-card/70 px-3 py-2.5 first:mt-2 last:mb-2 md:mx-0 md:my-0 md:min-h-0 md:px-3.5 md:py-3",
        isTempo ? "border-voice/25 bg-voice/6" : "border-border/80",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <UserAvatar
          user={{ id: user.id, name: user.name, avatarUrl: user.image ?? undefined }}
          size="lg"
        />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-medium">{user.name}</span>
            <span className="shrink-0 rounded-full bg-foreground/7 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {relation === "incoming" ? "Reçue" : "Envoyée"}
            </span>
            {isTempo && (
              <span className="shrink-0 items-center gap-1 rounded-full bg-voice/10 px-2 py-0.5 text-[11px] font-medium text-voice inline-flex">
                <HugeiconsIcon icon={HourglassIcon} size={11} strokeWidth={2} />
                Tempo
              </span>
            )}
          </div>
          <span className="sr-only">{status}</span>
          <span className="block truncate text-sm text-muted-foreground">
            <RequestLabel direction={relation} expiresAt={user.expiresAt} />
          </span>
        </div>
      </div>

      <FriendNote
        name={user.name}
        message={user.message}
        voice={user.voice}
        mine={relation === "outgoing"}
      />

      <div className="mt-2 flex items-center justify-end gap-1 border-t pt-2 md:mt-2 md:border-0 md:pt-0">
        <RelationActions
          name={user.name}
          relation={relation}
          onAdd={onAdd}
          onRemove={onRemove}
        />
      </div>
    </div>
  )
}
