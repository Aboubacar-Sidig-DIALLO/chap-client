"use client"

import { useState } from "react"
import { Add01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { Reveal } from "@/components/motion/reveal"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { getErrorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { GROUP_MAX_MEMBERS, GROUP_NAME_MAX_LENGTH } from "../lib/config"
import { useNow } from "../hooks/use-now"
import { defaultCustomLifetime, type LifetimeChoice, lifetimeChoices, lifetimeError } from "../lib/group-lifetime"
import type { NewGroupInput, PublicUser } from "../types"
import { FriendPicker, toggleId } from "./friend-picker"
import {
  type DescriptionDraft,
  EMPTY_DESCRIPTION,
  GroupDescriptionFields,
  hasVoiceToUpload,
  toPresentation,
} from "./group-description-fields"
import { LifetimePicker, type LifetimeValue } from "./lifetime-picker"

/** Ouverture d'une fenêtre, tenue par le parent. */
export interface DialogState {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface CreateGroupFormProps {
  friends: PublicUser[]
  onCreate: (input: NewGroupInput) => Promise<unknown>
}

/**
 * Création d'un groupe : un nom, une présentation si l'on veut (écrite ou
 * vocale, l'une ou l'autre), une durée s'il est éphémère, des amis cochés, c'est fait.
 * Feuille ancrée en bas sur mobile, fenêtre centrée sur grand écran.
 * L'ouverture est pilotée par le parent : elle peut aussi venir du panneau de bienvenue.
 */
export function CreateGroupDialog({ open, onOpenChange, friends, onCreate }: DialogState & CreateGroupFormProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Trigger className={buttonVariants({ variant: "ghost", size: "sm", className: "h-9 text-voice md:h-8" })}>
        <HugeiconsIcon icon={Add01Icon} strokeWidth={2} data-icon="inline-start" />
        Nouveau groupe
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
            <Dialog.Title className="text-lg font-semibold">Nouveau groupe</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">
              {friends.length > 0
                ? "Un nom, quelques mots ou un vocal pour le présenter, et les amis à inviter."
                : "Un groupe réunit vos amis. Ajoutez d'abord des amis grâce à la recherche."}
            </Dialog.Description>
          </div>

          {friends.length > 0 ? (
            // Remonté à chaque ouverture : le formulaire repart de zéro.
            <CreateGroupForm friends={friends} onCreate={onCreate} onDone={() => onOpenChange(false)} />
          ) : (
            <Dialog.Close className={buttonVariants({ variant: "outline", size: "lg", className: "h-11" })}>
              Compris
            </Dialog.Close>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function CreateGroupForm({
  friends,
  onCreate,
  onDone,
}: CreateGroupFormProps & { onDone: () => void }) {
  const [name, setName] = useState("")
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [lifetime, setLifetime] = useState<LifetimeValue>(null)
  const [description, setDescription] = useState<DescriptionDraft>(EMPTY_DESCRIPTION)
  const [error, setError] = useState<string | null>(null)
  /** Où en est l'envoi : le vocal part d'abord, puis le groupe est créé. */
  const [step, setStep] = useState<"voice" | "group" | null>(null)
  const isSubmitting = step !== null
  const now = new Date(useNow())
  const choices = lifetimeChoices(now)
  const [customDate, setCustomDate] = useState(() => defaultCustomLifetime(now))

  // Une date libre hors de la plage permise : son problème s'affiche sous le calendrier.
  const isCustomInvalid = lifetime === "custom" && lifetimeError(customDate, now) !== null
  const isFull = selectedIds.size >= GROUP_MAX_MEMBERS - 1
  // Micro encore ouvert : on attend la fin de l'enregistrement, pour ne rien perdre.
  const canSubmit = name.trim() !== "" && selectedIds.size > 0 && !isCustomInvalid && !description.isRecording && !isSubmitting

  function toggle(userId: string) {
    setError(null)
    setSelectedIds((current) => toggleId(current, userId))
  }

  /**
   * La date de fin, lue à l'envoi : « 24 h » part de la création, pas de
   * l'ouverture du formulaire ; un choix qui n'est plus proposé (minuit passé)
   * garde la date affichée.
   */
  function chosenExpiry(): Date | null {
    if (lifetime === null) return null
    if (lifetime === "custom") return customDate
    const isChosen = (choice: LifetimeChoice) => choice.id === lifetime
    return (lifetimeChoices(new Date()).find(isChosen) ?? choices.find(isChosen))?.date ?? null
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return

    const expiresAt = chosenExpiry()
    // La date libre a pu devenir trop proche depuis qu'on l'a choisie.
    const problem = expiresAt && lifetimeError(expiresAt, new Date())
    if (problem) {
      setError(problem)
      return
    }

    try {
      setStep(hasVoiceToUpload(description) ? "voice" : "group")
      const presentation = await toPresentation(description)
      setStep("group")
      await onCreate({
        name: name.trim(),
        memberIds: [...selectedIds],
        expiresAt: expiresAt?.toISOString() ?? null,
        ...presentation,
      })
      onDone()
    } catch (createError) {
      setError(getErrorMessage(createError))
      setStep(null)
    }
  }


  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-4">
      {/* Le calendrier ouvert, la feuille peut déborder : tout défile d'un bloc (rien ne se
          comprime), le bouton reste en bas. */}
      <div className="-mx-1 flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-1 [&>*]:shrink-0">
        <label className="flex flex-col gap-1.5">
          <span className="px-1 text-sm font-medium">Nom du groupe</span>
          <Input
            autoFocus
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setError(null)
            }}
            maxLength={GROUP_NAME_MAX_LENGTH}
            placeholder="Ex. La famille, Les collègues…"
            autoCapitalize="sentences"
            enterKeyHint="done"
            className="h-12 px-4 text-base sm:h-11"
          />
        </label>

        {/* Se présenter, comme on lance un tour de table : par écrit, ou de vive voix. */}
        <GroupDescriptionFields
          draft={description}
          onChange={(next) => {
            setDescription(next)
            setError(null)
          }}
          disabled={isSubmitting}
        />

        {/* Une soirée, un week-end : le groupe peut se dissoudre tout seul, comme les messages. */}
        <LifetimePicker
          choices={choices}
          value={lifetime}
          onChange={(next) => {
            setLifetime(next)
            setError(null)
          }}
          customDate={customDate}
          onCustomDateChange={(date) => {
            setCustomDate(date)
            setError(null)
          }}
          now={now}
        />

        <FriendPicker friends={friends} selectedIds={selectedIds} onToggle={toggle} isFull={isFull} />
        <Reveal show={selectedIds.size > 0} gap={16}>
          <p className="px-1 text-xs text-muted-foreground">
            Vos amis recevront une invitation et rejoindront le groupe s&apos;ils l&apos;acceptent.
          </p>
        </Reveal>

        <Reveal show={error !== null} gap={16}>
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        </Reveal>
      </div>

      <Button type="submit" size="lg" disabled={!canSubmit} className="h-12 shrink-0 text-base sm:h-11">
        {isSubmitting ? (
          <>
            <Spinner /> {step === "voice" ? "Envoi du vocal…" : "Création…"}
          </>
        ) : selectedIds.size > 0 ? (
          "Créer et inviter"
        ) : (
          "Créer le groupe"
        )}
      </Button>
    </form>
  )
}
