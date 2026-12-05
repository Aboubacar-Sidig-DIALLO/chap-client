"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { GROUP_MAX_MEMBERS } from "../../lib/config"
import type { GroupSummary, PublicUser } from "../../types"
import { PeopleInvitePicker } from "../people-invite-picker"
import { ViewHeader, type RunAction } from "./shared"

interface InviteFriendsProps {
  group: GroupSummary
  friends: PublicUser[]
  run: RunAction
  error: React.ReactNode
  onInvite: (memberIds: string[]) => Promise<void>
  onBack: () => void
}

/**
 * Inviter des personnes, amies ou non, qui ne sont ni membres ni déjà
 * invitées : vos amis d'abord, n'importe qui en cherchant son nom. Chacun
 * n'entre qu'en acceptant ; les invitations en attente comptent dans la
 * limite de places.
 */
export function InviteFriends({ group, friends, run, error, onInvite, onBack }: InviteFriendsProps) {
  const [selected, setSelected] = useState<ReadonlyMap<string, PublicUser>>(new Map())
  const [isSaving, setIsSaving] = useState(false)

  const unavailableIds = new Set([
    ...group.members.map((member) => member.id),
    ...group.pendingInvitations.map((invitation) => invitation.user.id),
  ])
  const isFull = unavailableIds.size + selected.size >= GROUP_MAX_MEMBERS
  const submitLabel = selected.size > 1 ? `Inviter ${selected.size} personnes` : "Inviter"

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (selected.size === 0 || isSaving) return
    setIsSaving(true)
    if (await run(() => onInvite([...selected.keys()]))) onBack()
    else setIsSaving(false)
  }

  return (
    <>
      <ViewHeader title="Ajouter des membres" description={`à « ${group.name} »`} onBack={onBack} />

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-4">
        <PeopleInvitePicker
          friends={friends}
          selected={selected}
          onChange={setSelected}
          unavailableIds={unavailableIds}
          isFull={isFull}
        />
        {error}
        <Button type="submit" size="lg" disabled={selected.size === 0 || isSaving} className="h-12 shrink-0 text-base sm:h-11">
          {isSaving && <Spinner />}
          {submitLabel}
        </Button>
      </form>
    </>
  )
}
