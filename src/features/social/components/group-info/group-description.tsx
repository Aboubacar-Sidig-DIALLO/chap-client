"use client"

import { useState } from "react"
import { Delete02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { VoiceNotePlayer } from "@/features/chat/components/voice-note-player"
import type { GroupPresentationInput, GroupSummary } from "../../types"
import {
  type DescriptionDraft,
  EMPTY_DESCRIPTION,
  GroupDescriptionFields,
  hasVoiceToUpload,
  toPresentation,
} from "../group-description-fields"
import { type RunAction, ViewHeader } from "./shared"

interface GroupDescriptionViewProps {
  group: GroupSummary
  run: RunAction
  error: React.ReactNode
  onChange: (presentation: GroupPresentationInput) => Promise<void>
  onBack: () => void
}

/** Le brouillon de départ : la présentation actuelle, dans son mode. */
function draftOf(group: GroupSummary): DescriptionDraft {
  return group.voiceDescription
    ? { ...EMPTY_DESCRIPTION, mode: "voice" }
    : { ...EMPTY_DESCRIPTION, text: group.description ?? "" }
}

/**
 * Propriétaire : changer la présentation du groupe, comme à sa création —
 * par écrit ou de vive voix, l'un ou l'autre —, ou la supprimer. Les membres
 * et les invités voient aussitôt la nouvelle.
 */
export function GroupDescriptionView({ group, run, error, onChange, onBack }: GroupDescriptionViewProps) {
  const [draft, setDraft] = useState(() => draftOf(group))
  /** Où en est l'enregistrement : le vocal part d'abord, puis la présentation change. */
  const [step, setStep] = useState<"voice" | "save" | "delete" | null>(null)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const isSaving = step !== null
  const hasPresentation = group.description !== null || group.voiceDescription !== null

  // Rien à enregistrer tant que rien n'a changé ; un texte vidé se supprime d'un geste dédié.
  const text = draft.text.trim()
  const hasChange =
    draft.mode === "voice" ? draft.take !== null : text !== "" && text !== (group.description ?? "")
  const canSave = hasChange && !draft.isRecording && !isSaving

  async function save(next: () => Promise<GroupPresentationInput>, nextStep: "save" | "delete") {
    const saved = await run(async () => {
      setStep(nextStep === "save" && hasVoiceToUpload(draft) ? "voice" : nextStep)
      const presentation = await next()
      setStep(nextStep)
      await onChange(presentation)
    })
    setStep(null)
    if (saved) onBack()
  }

  return (
    <>
      <ViewHeader title="Présentation" description="Ce que vos invités lisent ou écoutent" onBack={onBack} />
      {error}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (canSave) void save(() => toPresentation(draft), "save")
        }}
        className="flex flex-col gap-4"
      >
        <GroupDescriptionFields
          draft={draft}
          onChange={setDraft}
          disabled={isSaving}
          hideTitle
          currentVoice={
            group.voiceDescription && (
              <div className="flex flex-col gap-2 rounded-2xl border bg-card p-3">
                <p className="px-1 text-xs font-medium text-muted-foreground">
                  Présentation actuelle · enregistrez-en une autre pour la remplacer
                </p>
                <VoiceNotePlayer note={group.voiceDescription} label={`Présentation vocale de ${group.name}`} />
              </div>
            )
          }
        />

        <div className="flex flex-col gap-2">
          <Button type="submit" size="lg" disabled={!canSave} className="h-12 sm:h-11">
            {(step === "voice" || step === "save") && <Spinner />}
            {step === "voice" ? "Envoi du vocal…" : "Enregistrer"}
          </Button>
          {hasPresentation && (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={isSaving}
              onClick={() => setIsConfirmingDelete(true)}
              className="h-12 text-destructive hover:bg-destructive/10 hover:text-destructive sm:h-11"
            >
              {step === "delete" ? (
                <Spinner />
              ) : (
                <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} data-icon="inline-start" />
              )}
              Supprimer la présentation
            </Button>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={isConfirmingDelete}
        onOpenChange={setIsConfirmingDelete}
        title="Supprimer la présentation ?"
        description="Les membres et les invités ne la verront plus. Vous pourrez en ajouter une autre à tout moment."
        confirmLabel="Supprimer"
        onConfirm={() => void save(() => Promise.resolve({ description: null, voiceAttachmentId: null }), "delete")}
      />
    </>
  )
}
