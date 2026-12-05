"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { Call02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Reveal } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { joinCallHref, ROUTES } from "@/features/auth/lib/routes"
import { formatNameList } from "@/features/chat/lib/format"
import {
  FriendsActionIcon,
  FriendsActionLabel,
  friendsActionTriggerClass,
} from "@/features/social/components/friends-action-trigger"
import { FriendPicker, toggleId } from "@/features/social/components/friend-picker"
import type { PublicUser } from "@/features/social/types"
import { getErrorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { callInviteesApi } from "../lib/api"
import { MAX_CALL_INVITEES } from "../lib/config"

/**
 * Appeler plusieurs amis d’un coup, sans créer de groupe : chacun sonne, et
 * l’appel reste éphémère — comme « Annoncer », mais en direct vocal.
 */
export function MultiCallDialog({ friends }: { friends: PublicUser[] }) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Appeler plusieurs amis"
        className={friendsActionTriggerClass}
      >
        <FriendsActionIcon icon={Call02Icon} />
        <FriendsActionLabel>Appeler</FriendsActionLabel>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
        <Dialog.Popup
          from="bottom"
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col gap-5 rounded-t-3xl border-t bg-background p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl outline-none",
            "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:pb-6"
          )}
        >
          <div aria-hidden className="mx-auto -mt-2 h-1 w-10 shrink-0 rounded-full bg-muted sm:hidden" />
          <div className="space-y-1">
            <Dialog.Title className="text-lg font-semibold">Appeler plusieurs amis</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">
              Ça sonne chez chacun en même temps. Aucun groupe n&apos;est créé : l&apos;appel
              disparaît quand vous raccrochez.
            </Dialog.Description>
          </div>

          <MultiCallForm friends={friends} onDone={() => setOpen(false)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function MultiCallForm({
  friends,
  onDone,
}: {
  friends: PublicUser[]
  onDone: () => void
}) {
  const router = useRouter()
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sortedFriends = [...friends].sort((a, b) => a.name.localeCompare(b.name, "fr"))
  const chosen = sortedFriends.filter((friend) => selectedIds.has(friend.id))
  const canStart = chosen.length >= 2 && !isStarting

  function toggle(userId: string) {
    setError(null)
    setSelectedIds((current) => toggleId(current, userId))
  }

  function selectAll() {
    setError(null)
    setSelectedIds(new Set(sortedFriends.slice(0, MAX_CALL_INVITEES).map((friend) => friend.id)))
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canStart) return
    setIsStarting(true)
    setError(null)
    try {
      const { token } = await callInviteesApi.startAdhoc(chosen.map((friend) => friend.id))
      onDone()
      router.push(joinCallHref(ROUTES.callInvite(token)))
    } catch (startError: unknown) {
      setError(getErrorMessage(startError))
      setIsStarting(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex min-h-0 flex-col gap-4">
      <FriendPicker
        label="Qui appeler"
        friends={sortedFriends}
        selectedIds={selectedIds}
        onToggle={toggle}
        onSelectAll={selectAll}
        isFull={selectedIds.size >= MAX_CALL_INVITEES}
      />

      <Reveal show={error !== null} gap={16}>
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      </Reveal>

      <Button
        type="submit"
        size="lg"
        disabled={!canStart}
        className="h-12 shrink-0 bg-voice text-base text-voice-foreground hover:bg-voice/90 sm:h-11"
      >
        {isStarting ? (
          <>
            <Spinner /> Connexion…
          </>
        ) : chosen.length >= 2 ? (
          <>
            <HugeiconsIcon icon={Call02Icon} strokeWidth={2} data-icon="inline-start" />
            Appeler {formatNameList(chosen.map((friend) => friend.name))}
          </>
        ) : (
          "Choisissez au moins deux amis"
        )}
      </Button>
    </form>
  )
}
