"use client"

import { Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { type InvitationResponders, useInvitationResponse } from "../../hooks/use-invitation-response"

interface InvitationActionsProps extends InvitationResponders {
  invitationId: string
  groupName: string
}

/** Refuser ou rejoindre, directement depuis la ligne de l'invitation. */
export function InvitationActions({ invitationId, groupName, ...responders }: InvitationActionsProps) {
  const { pending, accept, decline } = useInvitationResponse(invitationId, responders)

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => void decline()}
        disabled={pending !== null}
        aria-label={`Refuser l'invitation au groupe ${groupName}`}
        className="size-9 text-muted-foreground hover:text-destructive"
      >
        {pending === "decline" ? <Spinner /> : <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />}
      </Button>
      <Button
        size="sm"
        onClick={() => void accept()}
        disabled={pending !== null}
        aria-label={`Rejoindre le groupe ${groupName}`}
        className="h-9 px-3.5"
      >
        {pending === "accept" ? (
          <Spinner />
        ) : (
          <HugeiconsIcon icon={Tick02Icon} strokeWidth={2} data-icon="inline-start" />
        )}
        Rejoindre
      </Button>
    </>
  )
}
