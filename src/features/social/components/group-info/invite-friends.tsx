"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { GROUP_MAX_MEMBERS } from "../../lib/config"
import type { GroupSummary, PublicUser } from "../../types"
import { FriendPicker, toggleId } from "../friend-picker"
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
 * Inviter des amis qui ne sont ni membres, ni déjà invités. Ils rejoignent
 * le groupe seulement s'ils acceptent ; les invitations en attente comptent
 * dans la limite de places.
 */
export function InviteFriends({ group, friends, run, error, onInvite, onBack }: InviteFriendsProps) {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [isSaving, setIsSaving] = useState(false)
  const unavailableIds = new Set([
    ...group.members.map((member) => member.id),
    ...group.pendingInvitations.map((invitation) => invitation.user.id),
  ])
  const candidates = friends.filter((friend) => !unavailableIds.has(friend.id))
  const isFull = unavailableIds.size + selectedIds.size >= GROUP_MAX_MEMBERS
  const submitLabel = selectedIds.size > 1 ? `Inviter ${selectedIds.size} personnes` : "Inviter"

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (selectedIds.size === 0 || isSaving) return
    setIsSaving(true)
    if (await run(() => onInvite([...selectedIds]))) onBack()
    else setIsSaving(false)
  }

  return (
    <>
      <ViewHeader title="Inviter des amis" description={`à rejoindre « ${group.name} »`} onBack={onBack} />

      {candidates.length === 0 ? (
        <p className="rounded-2xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
          Tous vos amis sont déjà membres ou invités. Ajoutez de nouveaux amis grâce à la recherche.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-4">
          <FriendPicker
            friends={candidates}
            selectedIds={selectedIds}
            onToggle={(userId) => setSelectedIds((current) => toggleId(current, userId))}
            isFull={isFull}
          />
          <p className="px-1 text-xs text-muted-foreground">
            Chacun reçoit une invitation et rejoint le groupe seulement s&apos;il l&apos;accepte.
          </p>
          {error}
          <Button type="submit" size="lg" disabled={selectedIds.size === 0 || isSaving} className="h-12 shrink-0 text-base sm:h-11">
            {isSaving && <Spinner />}
            {submitLabel}
          </Button>
        </form>
      )}
    </>
  )
}
