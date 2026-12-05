"use client"

import { useEffect, useState } from "react"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { ArrowRight01Icon, CallRinging01Icon, Link04Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { SHEET_BACKDROP_CLASS } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { formatNameList } from "@/features/chat/lib/format"
import { FriendPicker } from "@/features/social/components/friend-picker"
import { socialApi } from "@/features/social/lib/api"
import type { PublicUser } from "@/features/social/types"
import { getErrorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { RING_AGAIN_AFTER_MS } from "../lib/config"
import { useCall } from "./call-provider"

type PeopleState =
  | { status: "loading" }
  | { status: "ready"; people: PublicUser[] }
  | { status: "error"; message: string }

interface AddToCallDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Groupe : faire sonner des membres absents, ou quelqu'un d'extérieur.
   * Entre amis : faire sonner vos amis — l'appel s'élargit sans créer de groupe.
   */
  mode: "group" | "direct"
  groupId?: string
  /** Faire venir quelqu'un d'extérieur au groupe (lien à usage unique). */
  onInviteGuest?: () => void
}

/**
 * « Ajouter à l'appel » : des personnes absentes, à faire sonner d'un geste.
 * On ne fait entrer personne de force (son micro est à lui). En groupe, aussi
 * l'invitation par lien pour quelqu'un d'extérieur.
 */
export function AddToCallDialog({
  mode,
  groupId,
  open,
  onOpenChange,
  onInviteGuest,
}: AddToCallDialogProps) {
  const isGroup = mode === "group"
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={SHEET_BACKDROP_CLASS} />
        <Dialog.Popup
          from="bottom"
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col gap-5 overflow-y-auto overscroll-contain rounded-t-3xl border-t bg-background p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl outline-none",
            "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-sm sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:pb-6"
          )}
        >
          <div aria-hidden className="mx-auto -mt-2 h-1 w-10 shrink-0 rounded-full bg-muted sm:hidden" />
          <div className="space-y-1 text-center">
            <Dialog.Title className="text-lg font-semibold">
              {isGroup ? "Ajouter au direct" : "Ajouter à l'appel"}
            </Dialog.Title>
            <Dialog.Description className="text-sm text-balance text-muted-foreground">
              {isGroup
                ? "Ça sonne chez les membres choisis : ils rejoignent en un toucher."
                : "Ça sonne chez vos amis : ils rejoignent l'appel sans créer de groupe."}
            </Dialog.Description>
          </div>

          <PeopleRinger
            mode={mode}
            groupId={groupId}
            onDone={() => onOpenChange(false)}
          />

          {isGroup && onInviteGuest && (
            <button
              type="button"
              onClick={() => {
                onOpenChange(false)
                onInviteGuest()
              }}
              className="-mx-2 flex min-h-14 items-center gap-3 rounded-2xl px-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-foreground/70">
                <HugeiconsIcon icon={Link04Icon} size={16} strokeWidth={2} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">Quelqu&apos;un d&apos;extérieur</span>
                <span className="truncate text-sm text-muted-foreground">Un lien pour le temps de l&apos;appel</span>
              </span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} aria-hidden className="shrink-0 text-muted-foreground" />
            </button>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Les personnes à faire venir, cochées puis appelées. */
function PeopleRinger({
  mode,
  groupId,
  onDone,
}: {
  mode: "group" | "direct"
  groupId?: string
  onDone: () => void
}) {
  const { call, session, currentUserId } = useCall()
  const [state, setState] = useState<PeopleState>({ status: "loading" })
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [isRinging, setIsRinging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isCurrent = true
    const load =
      mode === "group" && groupId
        ? socialApi.getGroup(groupId).then((group) => group.members as PublicUser[])
        : socialApi.getFriends().then((overview) => overview.friends)

    load
      .then((people) => isCurrent && setState({ status: "ready", people }))
      .catch((loadError: unknown) =>
        isCurrent && setState({ status: "error", message: getErrorMessage(loadError) })
      )
    return () => {
      isCurrent = false
    }
  }, [mode, groupId])

  if (state.status !== "ready") {
    return (
      <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
        {state.status === "loading" ? (
          <>
            <Spinner size={16} /> Chargement…
          </>
        ) : (
          state.message
        )}
      </p>
    )
  }

  const presentIds = new Set(call.participants.map((participant) => participant.user.id))
  const absent = state.people.filter((person) => person.id !== currentUserId && !presentIds.has(person.id))
  const chosen = absent.filter((person) => selectedIds.has(person.id))

  if (absent.length === 0) {
    return (
      <p role="status" className="py-4 text-center text-sm text-muted-foreground">
        {mode === "group"
          ? "Tout le groupe est déjà dans le direct."
          : "Tous vos amis sont déjà dans l'appel, ou vous n'en avez pas encore."}
      </p>
    )
  }

  function toggle(userId: string) {
    setError(null)
    setSelectedIds((current) => {
      const next = new Set(current)
      if (!next.delete(userId)) next.add(userId)
      return next
    })
  }

  async function ring() {
    if (chosen.length === 0 || isRinging) return
    setIsRinging(true)
    const ringError = await session.ringMembers(chosen)
    setIsRinging(false)
    if (ringError) setError(ringError)
    else onDone()
  }

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <FriendPicker
        friends={absent}
        selectedIds={selectedIds}
        onToggle={toggle}
        label={mode === "group" ? `Absents du direct · ${absent.length}` : `Vos amis · ${absent.length}`}
        onSelectAll={() => setSelectedIds(new Set(absent.map((person) => person.id)))}
      />
      {error && (
        <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        size="lg"
        disabled={chosen.length === 0 || isRinging || call.status !== "joined"}
        onClick={() => void ring()}
        className="h-12 shrink-0 bg-voice text-base text-voice-foreground hover:bg-voice/90 sm:h-11"
      >
        {isRinging ? <Spinner /> : <HugeiconsIcon icon={CallRinging01Icon} strokeWidth={2} data-icon="inline-start" />}
        {chosen.length === 0
          ? "Choisissez qui faire venir"
          : `Faire sonner chez ${formatNameList(chosen.map((person) => person.name))}`}
      </Button>
      <p className="-mt-2 text-center text-xs text-muted-foreground">
        Une même personne ne resonne pas avant {RING_AGAIN_AFTER_MS / 1000} secondes.
      </p>
    </div>
  )
}
