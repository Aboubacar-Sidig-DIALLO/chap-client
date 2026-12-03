"use client"

import { Add01Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { VoiceNotePlayer } from "@/features/chat/components/voice-note-player"
import type { GroupVoiceDescription } from "../types"

interface GroupAboutProps {
  name: string
  description: string | null
  voiceDescription: GroupVoiceDescription | null
  /** Propriétaire : changer ou supprimer la présentation, ou en ajouter une. */
  onEdit?: () => void
}

/**
 * La présentation d'un groupe : sa voix (on l'écoute d'un geste) ou ses mots.
 * Sans présentation, rien — sauf pour le propriétaire, invité à en ajouter une.
 */
export function GroupAbout({ name, description, voiceDescription, onEdit }: GroupAboutProps) {
  if (!description && !voiceDescription) {
    if (!onEdit) return null
    return (
      <button
        type="button"
        onClick={onEdit}
        className="flex w-full items-center gap-2 rounded-2xl border border-dashed px-3.5 py-3 text-sm text-muted-foreground outline-none transition-colors hover:border-voice/50 hover:bg-voice/5 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2} aria-hidden />
        Présenter le groupe, par écrit ou de vive voix
      </button>
    )
  }

  return (
    <section aria-label={`Présentation de ${name}`} className="flex items-start gap-2 rounded-2xl border bg-card p-3.5">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {voiceDescription && <VoiceNotePlayer note={voiceDescription} label={`Présentation vocale de ${name}`} />}
        {description && (
          <p className="px-0.5 text-sm leading-relaxed break-words whitespace-pre-line text-pretty">{description}</p>
        )}
      </div>
      {onEdit && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Modifier ou supprimer la présentation"
          onClick={onEdit}
          className="-my-1 -mr-1.5 size-9 shrink-0 text-muted-foreground"
        >
          <HugeiconsIcon icon={PencilEdit02Icon} size={18} strokeWidth={2} />
        </Button>
      )}
    </section>
  )
}
