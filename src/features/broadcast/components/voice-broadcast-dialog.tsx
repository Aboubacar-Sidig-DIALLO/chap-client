"use client"

import { useState } from "react"
import { CheckmarkCircle02Icon, Megaphone01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { AutoHeight } from "@/components/motion/auto-height"
import { Reveal } from "@/components/motion/reveal"
import { Swap } from "@/components/motion/swap"
import { Button, buttonVariants } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { formatNameList } from "@/features/chat/lib/format"
import type { VoiceRecording } from "@/features/chat/lib/voice-recording"
import { FriendPicker, toggleId } from "@/features/social/components/friend-picker"
import type { PublicUser } from "@/features/social/types"
import { cn } from "@/lib/utils"
import { useVoiceBroadcast } from "../hooks/use-voice-broadcast"
import { BROADCAST_MAX_RECIPIENTS } from "../lib/config"
import type { VoiceBroadcastResult } from "../types"
import { BroadcastRecorder } from "./broadcast-recorder"

/**
 * « J'ai déménagé », « Bonne année à tous ! » : un vocal enregistré une
 * fois, envoyé à plusieurs amis cochés. Chacun le reçoit dans sa
 * conversation privée et y répond en privé ; personne ne voit qui d'autre
 * l'a reçu, et aucun groupe n'est créé.
 * Feuille ancrée en bas sur mobile, fenêtre centrée sur grand écran.
 */
export function VoiceBroadcastDialog({ friends }: { friends: PublicUser[] }) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog.Root open={open} onOpenChange={(next) => setOpen(next)}>
      <Dialog.Trigger
        title="Envoyer un vocal à plusieurs amis"
        className={buttonVariants({ variant: "ghost", size: "sm", className: "h-9 text-voice md:h-8" })}
      >
        <HugeiconsIcon icon={Megaphone01Icon} strokeWidth={2} data-icon="inline-start" />
        Annoncer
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
            <Dialog.Title className="text-lg font-semibold">Un vocal à plusieurs amis</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">
              Chacun le reçoit dans votre conversation privée et vous y répond. Personne ne voit qui
              d&apos;autre l&apos;a reçu.
            </Dialog.Description>
          </div>

          {/* Remonté à chaque ouverture : on repart de zéro. */}
          <BroadcastForm friends={friends} onDone={() => setOpen(false)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function BroadcastForm({ friends, onDone }: { friends: PublicUser[]; onDone: () => void }) {
  const [recording, setRecording] = useState<VoiceRecording | null>(null)
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const { isSending, result, error, send, clearError } = useVoiceBroadcast()

  const sortedFriends = [...friends].sort((a, b) => a.name.localeCompare(b.name, "fr"))
  const nameOf = (userId: string) => friends.find((friend) => friend.id === userId)?.name ?? "Un ami"
  const canSend = recording !== null && selectedIds.size > 0 && !isSending

  function toggle(userId: string) {
    clearError()
    setSelectedIds((current) => toggleId(current, userId))
  }

  function selectAll() {
    setSelectedIds(new Set(sortedFriends.slice(0, BROADCAST_MAX_RECIPIENTS).map((friend) => friend.id)))
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (canSend) void send(recording, [...selectedIds])
  }

  // Parti (même en partie) : place au bilan, d'où l'on réessaie pour les autres.
  if (result && recording) {
    return (
      <BroadcastOutcome
        result={result}
        nameOf={nameOf}
        isRetrying={isSending}
        error={error}
        onRetry={() => void send(recording, result.failed.map((item) => item.userId))}
        onClose={onDone}
      />
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-4">
      <BroadcastRecorder
        disabled={isSending}
        onChange={(next) => {
          clearError()
          setRecording(next)
        }}
      />

      <FriendPicker
        label="Destinataires"
        friends={sortedFriends}
        selectedIds={selectedIds}
        onToggle={toggle}
        onSelectAll={selectAll}
        isFull={selectedIds.size >= BROADCAST_MAX_RECIPIENTS}
      />

      <Reveal show={error !== null} gap={16}>
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      </Reveal>

      <Button type="submit" size="lg" disabled={!canSend} className="h-12 shrink-0 text-base sm:h-11">
        {isSending ? (
          <>
            <Spinner /> Envoi…
          </>
        ) : error ? (
          "Réessayer"
        ) : selectedIds.size > 0 ? (
          `Envoyer à ${selectedIds.size} ami${selectedIds.size > 1 ? "s" : ""}`
        ) : (
          "Envoyer"
        )}
      </Button>
    </form>
  )
}

interface BroadcastOutcomeProps {
  result: VoiceBroadcastResult
  nameOf: (userId: string) => string
  /** Nouvel essai en cours, pour ceux chez qui il n'est pas parti. */
  isRetrying: boolean
  /** Le nouvel essai n'a pas abouti (réseau). */
  error: string | null
  onRetry: () => void
  onClose: () => void
}

/** Ce qu'est devenu le vocal : chez qui il est parti, et chez qui pas (avec la raison). */
function BroadcastOutcome({ result, nameOf, isRetrying, error, onRetry, onClose }: BroadcastOutcomeProps) {
  const sentNames = result.sentTo.map(nameOf)
  const hasFailures = result.failed.length > 0

  return (
    <AutoHeight>
      <Swap swapKey={`${result.sentTo.length}:${result.failed.length}`} className="flex flex-col gap-5">
        <div role="status" className="flex flex-col items-center gap-3 text-center">
          {sentNames.length > 0 && (
            <span className="grid size-14 place-items-center rounded-full bg-voice/10 text-voice">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={30} strokeWidth={2} aria-hidden />
            </span>
          )}
          <div className="space-y-1">
            <p className="font-semibold">{sentNames.length > 0 ? "C'est parti !" : "Le vocal n'est pas parti"}</p>
            {sentNames.length > 0 && (
              <p className="text-sm text-balance text-muted-foreground">
                {formatNameList(sentNames)} {sentNames.length > 1 ? "l'ont reçu" : "l'a reçu"}, chacun dans
                votre conversation privée.
              </p>
            )}
          </div>
        </div>

        {hasFailures && (
          <ul className="flex flex-col gap-1 rounded-2xl bg-destructive/10 px-4 py-3 text-sm">
            {result.failed.map(({ userId, error }) => (
              <li key={userId}>
                <span className="font-medium">{nameOf(userId)}</span>
                <span className="text-destructive"> · {error}</span>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p role="alert" className="text-center text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          {hasFailures && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isRetrying}
              onClick={onRetry}
              className="h-12 flex-1 sm:h-11"
            >
              {isRetrying ? (
                <>
                  <Spinner /> Envoi…
                </>
              ) : (
                "Réessayer"
              )}
            </Button>
          )}
          <Button type="button" size="lg" autoFocus onClick={onClose} className="h-12 flex-1 sm:h-11">
            {hasFailures ? "Fermer" : "Terminé"}
          </Button>
        </div>
      </Swap>
    </AutoHeight>
  )
}
