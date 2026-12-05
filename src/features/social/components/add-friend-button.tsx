"use client"

import { useState } from "react"
import { UserAdd01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import type { FriendRequestInput } from "../types"
import { AddFriendDialog } from "./add-friend-dialog"

interface AddFriendButtonProps {
  name: string
  /** Envoie la demande, avec son mot. Lève l'erreur pour le formulaire. */
  onRequest: (input: FriendRequestInput) => Promise<unknown>
}

/**
 * « Ajouter » ouvre la demande : un mot, écrit ou dit, et pour combien de
 * temps. Rien n'est envoyé tant qu'on n'a pas confirmé.
 */
export function AddFriendButton({ name, onRequest }: AddFriendButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} className="h-9 px-3.5">
        <HugeiconsIcon icon={UserAdd01Icon} strokeWidth={2} data-icon="inline-start" />
        Ajouter
      </Button>
      <AddFriendDialog open={open} name={name} onOpenChange={setOpen} onRequest={onRequest} />
    </>
  )
}
