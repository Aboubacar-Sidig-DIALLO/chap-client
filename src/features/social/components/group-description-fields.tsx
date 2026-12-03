"use client"

import { useEffect, useId, useState } from "react"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { EmojiTextField } from "@/features/chat/components/emoji-text-field"
import {
  ModeSwitch,
  SwitchModeConfirm,
  type VoiceOrTextMode,
} from "@/features/chat/components/voice-or-text-switch"
import { type Take, VoiceTakeRecorder } from "@/features/chat/components/voice-take-recorder"
import { uploadAttachment } from "@/features/chat/lib/attachments"
import { GROUP_DESCRIPTION_MAX_LENGTH, GROUP_VOICE_DESCRIPTION_MAX_MS } from "../lib/config"
import type { GroupPresentationInput } from "../types"

/** La présentation en préparation : écrite ou dite — l'une ou l'autre, tenue par le formulaire. */
export interface DescriptionDraft {
  mode: VoiceOrTextMode
  text: string
  /** Le vocal enregistré, gardé jusqu'à l'envoi. */
  take: Take | null
  /** Micro ouvert : le formulaire attend la fin de l'enregistrement. */
  isRecording: boolean
}

export const EMPTY_DESCRIPTION: DescriptionDraft = { mode: "text", text: "", take: null, isRecording: false }

/** Le brouillon contient un vocal à envoyer avant d'enregistrer la présentation. */
export function hasVoiceToUpload(draft: DescriptionDraft) {
  return draft.mode === "voice" && draft.take !== null
}

/**
 * Ce que le brouillon devient pour l'API : le texte, ou le vocal (envoyé
 * ici même) ; vide, aucune présentation. Lève l'erreur d'envoi du vocal.
 */
export async function toPresentation(draft: DescriptionDraft): Promise<GroupPresentationInput> {
  if (draft.mode === "text") return { description: draft.text.trim() || null, voiceAttachmentId: null }
  if (!draft.take) return { description: null, voiceAttachmentId: null }

  const { recording } = draft.take
  const attachment = await uploadAttachment(recording.file, {
    voice: { durationMs: recording.durationMs, waveform: recording.waveform },
  })
  return { description: null, voiceAttachmentId: attachment.id }
}

interface GroupDescriptionFieldsProps {
  draft: DescriptionDraft
  /** Le setter d'état du formulaire : chaque changement part de la dernière version. */
  onChange: React.Dispatch<React.SetStateAction<DescriptionDraft>>
  disabled: boolean
  /** Sans titre : la vue qui l'accueille en a déjà un. */
  hideTitle?: boolean
  /** Au-dessus de l'enregistreur : la présentation vocale actuelle, à remplacer. */
  currentVoice?: React.ReactNode
}

/**
 * Présenter le groupe à sa création, comme on lance un tour de table : par
 * écrit, ou de vive voix (« Ici, on organise le foot du dimanche ! ») — l'un
 * ou l'autre. Facultatif : vide, il n'y a pas de présentation. Les invités la
 * lisent ou l'écoutent avant d'accepter.
 *
 * Changer de mode avec un brouillon commencé demande confirmation : il est
 * alors abandonné.
 */
export function GroupDescriptionFields({
  draft,
  onChange,
  disabled,
  hideTitle = false,
  currentVoice,
}: GroupDescriptionFieldsProps) {
  const titleId = useId()
  /** Le mode demandé, en attente de confirmation. */
  const [pendingMode, setPendingMode] = useState<VoiceOrTextMode | null>(null)
  const hasDraft = draft.mode === "voice" ? draft.take !== null || draft.isRecording : draft.text.trim() !== ""

  // Le vocal réécouté ne reste en mémoire que le temps de la préparation.
  const { take } = draft
  useEffect(() => {
    if (take) return () => URL.revokeObjectURL(take.url)
  }, [take])

  function requestMode(mode: VoiceOrTextMode) {
    if (mode === draft.mode) return
    if (hasDraft) setPendingMode(mode)
    else onChange({ ...EMPTY_DESCRIPTION, mode })
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h3 id={titleId} className={hideTitle ? "sr-only" : "px-1 text-sm font-medium"}>
        Présentation <span className="font-normal text-muted-foreground">· facultative</span>
      </h3>

      <ModeSwitch mode={draft.mode} onChange={requestMode} disabled={disabled} label="Présentation du groupe" />
      <SwitchModeConfirm
        pendingMode={pendingMode}
        onConfirm={() => {
          if (pendingMode) onChange({ ...EMPTY_DESCRIPTION, mode: pendingMode })
          setPendingMode(null)
        }}
        onCancel={() => setPendingMode(null)}
      />

      <AutoHeight>
        <Swap swapKey={draft.mode}>
          {draft.mode === "text" ? (
            <EmojiTextField
              value={draft.text}
              onChange={(text) => onChange((current) => ({ ...current, text }))}
              maxLength={GROUP_DESCRIPTION_MAX_LENGTH}
              label="Présentation du groupe"
              placeholder="À quoi sert ce groupe ? Ex. Le foot du dimanche…"
              disabled={disabled}
              singleLine
            />
          ) : (
            <div className="flex flex-col gap-2">
              {/* Tant qu'aucun nouveau vocal n'est enregistré, l'actuel reste là, à réécouter. */}
              {!draft.take && !draft.isRecording && currentVoice}
              <VoiceTakeRecorder
              take={draft.take}
              onTakeChange={(next) => onChange((current) => ({ ...current, take: next }))}
              disabled={disabled}
              maxDurationMs={GROUP_VOICE_DESCRIPTION_MAX_MS}
              prompt="Présentez le groupe à voix haute"
              onRecordingChange={(isRecording) => onChange((current) => ({ ...current, isRecording }))}
              />
            </div>
          )}
        </Swap>
      </AutoHeight>
    </section>
  )
}
