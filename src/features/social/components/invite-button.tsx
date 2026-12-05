"use client"

import { useState } from "react"
import { QrCodeIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { InviteFriendDialog } from "@/features/invites/components/invite-friend-dialog"
import {
  FriendsActionIcon,
  FriendsActionLabel,
  friendsActionTriggerClass,
} from "./friends-action-trigger"

interface InviteButtonProps extends Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className"> {
  label?: string
  /** Style du bandeau Amis : mobile = icône + texte, desktop = icône + pastille au survol. */
  toolbar?: boolean
}

/**
 * Invite quelqu'un à devenir ami, par QR code ou lien valable une minute.
 * Sans compte, il en crée un, puis revient à l'invitation.
 */
export function InviteButton({
  variant = "outline",
  label = "Inviter un ami",
  toolbar = false,
  className,
  ...props
}: InviteButtonProps) {
  const [isOpen, setIsOpen] = useState(false)

  if (toolbar) {
    return (
      <>
        <button
          type="button"
          aria-label={label}
          onClick={() => setIsOpen(true)}
          className={friendsActionTriggerClass}
        >
          <FriendsActionIcon icon={QrCodeIcon} />
          <FriendsActionLabel>Inviter</FriendsActionLabel>
        </button>
        <InviteFriendDialog open={isOpen} onOpenChange={setIsOpen} />
      </>
    )
  }

  return (
    <>
      <Button variant={variant} onClick={() => setIsOpen(true)} className={className} {...props}>
        <HugeiconsIcon icon={QrCodeIcon} strokeWidth={2} data-icon="inline-start" />
        {label}
      </Button>
      <InviteFriendDialog open={isOpen} onOpenChange={setIsOpen} />
    </>
  )
}
