"use client"

import { useState } from "react"
import { Cancel01Icon, Tick02Icon, UserCheck01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import type { FriendRequestInput, Relation } from "../types"
import { AddFriendButton } from "./add-friend-button"

interface RelationActionsProps {
  name: string
  relation: Relation
  /** Accepte sa demande, à ses conditions. */
  onAdd?: () => Promise<unknown>
  /** Nouvelle demande, avec un mot. Lève l'erreur pour le formulaire. */
  onRequest?: (input: FriendRequestInput) => Promise<unknown>
  onRemove: () => Promise<unknown>
}

/**
 * Les actions possibles avec quelqu'un, selon le lien que l'on a avec lui :
 * l'ajouter (pour de bon ou tempo), accepter ou refuser sa demande,
 * annuler la sienne.
 */
export function RelationActions({ name, relation, onAdd, onRequest, onRemove }: RelationActionsProps) {
  const [isBusy, setIsBusy] = useState(false)

  async function run(action: () => Promise<unknown>) {
    setIsBusy(true)
    await action()
    setIsBusy(false)
  }

  if (isBusy) return <Spinner className="mx-3 text-muted-foreground" />

  switch (relation) {
    case "none":
      return onRequest ? <AddFriendButton name={name} onRequest={onRequest} /> : null
    case "incoming":
      return (
        <>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => run(onRemove)}
            aria-label={`Refuser la demande de ${name}`}
            className="size-9 text-muted-foreground md:size-8 md:hover:bg-background"
          >
            <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
          </Button>
          <Button
            size="sm"
            onClick={() => run(() => onAdd?.() ?? Promise.resolve())}
            className="h-9 px-3.5 md:h-8 md:rounded-full md:px-4"
          >
            <HugeiconsIcon icon={Tick02Icon} strokeWidth={2} data-icon="inline-start" />
            Accepter
          </Button>
        </>
      )
    case "outgoing":
      return (
        <Button
          variant="outline"
          size="sm"
          onClick={() => run(onRemove)}
          aria-label={`Annuler la demande envoyée à ${name}`}
          className="h-9 px-3.5 md:h-8 md:rounded-full"
        >
          Annuler
        </Button>
      )
    case "friend":
      return (
        <span className="flex items-center gap-1 px-2 text-sm font-medium text-muted-foreground">
          <HugeiconsIcon icon={UserCheck01Icon} size={16} strokeWidth={2} />
          Ami
        </span>
      )
  }
}
