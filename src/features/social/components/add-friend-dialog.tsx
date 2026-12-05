"use client"

import { useEffect, useRef, useState } from "react"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { getErrorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { FRIEND_NOTE_MAX_LENGTH, FRIEND_NOTE_VOICE_MAX_MS } from "../lib/config"
import { useNow } from "../hooks/use-now"
import {
  formatDissolution,
  friendshipLifetimeChoices,
  type FriendshipLifetimeChoiceId,
} from "../lib/group-lifetime"
import type { FriendRequestInput } from "../types"
import {
  EMPTY_VOICE_OR_TEXT,
  hasVoiceToUpload,
  uploadDraftVoice,
  type VoiceOrTextDraft,
  VoiceOrTextFields,
} from "./voice-or-text-fields"

interface AddFriendDialogProps {
  open: boolean
  name: string
  onOpenChange: (open: boolean) => void
  /** Envoie la demande. Lève l'erreur pour l'afficher ici. */
  onRequest: (input: FriendRequestInput) => Promise<unknown>
}

/**
 * Demander quelqu'un en ami depuis la recherche : un mot, écrit ou dit,
 * facultatif, et pour combien de temps. Feuille en bas sur mobile, fenêtre
 * au centre sur grand écran.
 */
export function AddFriendDialog({ open, name, onOpenChange, onRequest }: AddFriendDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
        <Dialog.Popup
          from="bottom"
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col gap-5 rounded-t-3xl border-t bg-background p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl outline-none",
            "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:pb-6",
          )}
        >
          <div aria-hidden className="mx-auto -mt-2 h-1 w-10 shrink-0 rounded-full bg-muted sm:hidden" />
          <div className="space-y-1">
            <Dialog.Title className="text-lg font-semibold">Ajouter {name}</Dialog.Title>
            <Dialog.Description className="text-sm text-pretty text-muted-foreground">
              Un mot pour vous présenter, écrit ou dit. Rien n&apos;est obligatoire.
            </Dialog.Description>
          </div>
          {open && <AddFriendForm name={name} onRequest={onRequest} onDone={() => onOpenChange(false)} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function AddFriendForm({
  name,
  onRequest,
  onDone,
}: {
  name: string
  onRequest: (input: FriendRequestInput) => Promise<unknown>
  onDone: () => void
}) {
  const [draft, setDraft] = useState<VoiceOrTextDraft>(EMPTY_VOICE_OR_TEXT)
  const [lifetimeId, setLifetimeId] = useState<FriendshipLifetimeChoiceId | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState<"voice" | "request" | null>(null)
  const alive = useRef(true)
  const now = new Date(useNow(60_000))
  const choices = friendshipLifetimeChoices(now)
  const isSubmitting = step !== null
  const chosen = lifetimeId ? choices.find((choice) => choice.id === lifetimeId) : undefined

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft.isRecording || isSubmitting) return
    const fresh = friendshipLifetimeChoices(new Date())
    const expiresAt = lifetimeId ? fresh.find((choice) => choice.id === lifetimeId)?.date : null
    if (lifetimeId && !expiresAt) {
      setError("Cette durée n'est plus disponible. Choisissez-en une autre.")
      setLifetimeId(null)
      return
    }

    try {
      setError(null)
      setStep(hasVoiceToUpload(draft) ? "voice" : "request")
      const note =
        draft.mode === "text"
          ? { message: draft.text.trim() || null, voiceAttachmentId: null }
          : { message: null, voiceAttachmentId: await uploadDraftVoice(draft) }
      setStep("request")
      await onRequest({ expiresAt: expiresAt?.toISOString() ?? null, ...note })
      if (alive.current) onDone()
    } catch (requestError) {
      if (!alive.current) return
      setError(getErrorMessage(requestError))
      setStep(null)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-4">
      <div className="-mx-1 flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-1 [&>*]:shrink-0">
        <VoiceOrTextFields
          draft={draft}
          onChange={(next) => {
            setDraft(next)
            setError(null)
          }}
          disabled={isSubmitting}
          title="Votre message"
          optionalLabel="facultatif"
          label={`Message pour ${name}`}
          text={{
            maxLength: FRIEND_NOTE_MAX_LENGTH,
            placeholder: "Salut, on se connaît de…",
            singleLine: true,
          }}
          voice={{ maxDurationMs: FRIEND_NOTE_VOICE_MAX_MS, prompt: "Dites-lui bonjour" }}
        />

        <fieldset className="flex flex-col gap-2">
          <legend className="px-1 text-sm font-medium">Pour combien de temps</legend>
          <div className="flex flex-wrap gap-2">
            <DurationChoice
              label="Pour de bon"
              checked={lifetimeId === null}
              onSelect={() => {
                setLifetimeId(null)
                setError(null)
              }}
            />
            {choices.map((choice) => (
              <DurationChoice
                key={choice.id}
                label={choice.label}
                checked={lifetimeId === choice.id}
                onSelect={() => {
                  setLifetimeId(choice.id)
                  setError(null)
                }}
              />
            ))}
          </div>
          <p className="px-1 text-xs text-pretty text-muted-foreground">
            {chosen
              ? `Jusqu'à ${formatDissolution(chosen.date, now)}. Le lien s'efface ensuite, sauf si vous le gardez tous les deux.`
              : "Jusqu'à ce que l'un de vous y mette fin."}
          </p>
        </fieldset>

        {error !== null && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <Button type="submit" size="lg" disabled={draft.isRecording || isSubmitting} className="h-12 shrink-0 text-base sm:h-11">
        {isSubmitting ? (
          <>
            <Spinner /> {step === "voice" ? "Envoi du vocal…" : "Envoi…"}
          </>
        ) : (
          "Envoyer la demande"
        )}
      </Button>
    </form>
  )
}

function DurationChoice({
  label,
  checked,
  onSelect,
}: {
  label: string
  checked: boolean
  onSelect: () => void
}) {
  return (
    <label
      className={cn(
        "h-8 cursor-pointer rounded-full border px-3 text-sm leading-8",
        "focus-within:ring-[3px] focus-within:ring-ring/50",
        checked ? "border-transparent bg-foreground text-background" : "border-border bg-background text-foreground",
      )}
    >
      <input type="radio" name="friend-duration" className="sr-only" checked={checked} onChange={onSelect} />
      {label}
    </label>
  )
}
