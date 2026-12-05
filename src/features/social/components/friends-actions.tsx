"use client"

import { useState } from "react"
import { Call02Icon, Megaphone01Icon, QrCodeIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ExpandingButtonGroup,
  type ExpandingButtonItem,
} from "@/components/expanding-button-group"
import { BroadcastDialog } from "@/features/broadcast/components/broadcast-dialog"
import { MultiCallDialog } from "@/features/call-invitees/components/multi-call-dialog"
import { useMediaQuery } from "@/features/chat/hooks/use-media-query"
import { InviteFriendDialog } from "@/features/invites/components/invite-friend-dialog"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import type { PublicUser } from "../types"

type FriendsActionId = "call" | "broadcast" | "invite"

interface FriendsActionsProps {
  /** Amis joignables (non bloqués) : l’appel à plusieurs et l’annonce dès deux. */
  reachable: PublicUser[]
}

/**
 * Actions du bandeau Amis : appeler à plusieurs, annoncer, inviter.
 * Mobile : libellés toujours visibles. Desktop : capsule dense, libellé au
 * survol / focus.
 */
export function FriendsActions({ reachable }: FriendsActionsProps) {
  const isSimple = useSimpleMode()
  // SSR = pas desktop → libellés visibles (mobile-first, pas de flash d’icônes seules).
  const isDesktop = useMediaQuery("(min-width: 768px)")
  const [openAction, setOpenAction] = useState<FriendsActionId | null>(null)
  // Mode simplifié : on garde seulement « Inviter », moins de boutons accessoires.
  const canReachMany = !isSimple && reachable.length >= 2

  const items: ExpandingButtonItem[] = [
    ...(canReachMany
      ? [
          {
            id: "call",
            label: "Appeler",
            icon: <HugeiconsIcon icon={Call02Icon} strokeWidth={2} />,
            onClick: () => setOpenAction("call"),
          },
          {
            id: "broadcast",
            label: "Annoncer",
            icon: <HugeiconsIcon icon={Megaphone01Icon} strokeWidth={2} />,
            onClick: () => setOpenAction("broadcast"),
          },
        ]
      : []),
    {
      id: "invite",
      label: "Inviter",
      icon: <HugeiconsIcon icon={QrCodeIcon} strokeWidth={2} />,
      onClick: () => setOpenAction("invite"),
    },
  ]

  return (
    <>
      <ExpandingButtonGroup
        items={items}
        size={isDesktop ? "sm" : "md"}
        label="Actions amis"
        alwaysShowLabels={!isDesktop}
        className="max-w-full bg-card text-voice shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--voice)_28%,var(--border))]"
      />

      {canReachMany ? (
        <>
          <MultiCallDialog
            friends={reachable}
            open={openAction === "call"}
            onOpenChange={(open) => setOpenAction(open ? "call" : null)}
          />
          <BroadcastDialog
            friends={reachable}
            open={openAction === "broadcast"}
            onOpenChange={(open) => setOpenAction(open ? "broadcast" : null)}
          />
        </>
      ) : null}

      <InviteFriendDialog
        open={openAction === "invite"}
        onOpenChange={(open) => setOpenAction(open ? "invite" : null)}
      />
    </>
  )
}
