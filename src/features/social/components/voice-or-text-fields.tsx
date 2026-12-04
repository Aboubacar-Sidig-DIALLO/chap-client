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

/** Un texte en préparation : écrit ou dit — l'un ou l'autre, tenu par le formulaire. */
export interface VoiceOrTextDraft {
  mode: VoiceOrTextMode
  text: string
  /** Le vocal enregistré, gardé jusqu'à l'envoi. */
  take: Take | null
  /** Micro ouvert : le formulaire attend la fin de l'enregistrement. */
  isRecording: boolean
}

export const EMPTY_VOICE_OR_TEXT: VoiceOrTextDraft = { mode: "text", text: "", take: null, isRecording: false }

/** Le brouillon contient un vocal à envoyer avant d'enregistrer le formulaire. */
export function hasVoiceToUpload(draft: VoiceOrTextDraft) {
  return draft.mode === "voice" && draft.take !== null
}

/**
 * Envoie le vocal du brouillon (`POST /attachments`) : le serveur le garde
 * ensuite pour de bon. Renvoie son id, ou `null` sans vocal ; lève l'erreur d'envoi.
 */
export async function uploadDraftVoice(draft: VoiceOrTextDraft): Promise<string | null> {
  if (!hasVoiceToUpload(draft) || !draft.take) return null
  const { recording } = draft.take
  const attachment = await uploadAttachment(recording.file, {
    voice: { durationMs: recording.durationMs, waveform: recording.waveform },
  })
  return attachment.id
}

interface VoiceOrTextFieldsProps {
  draft: VoiceOrTextDraft
  /** Le setter d'état du formulaire : chaque changement part de la dernière version. */
  onChange: React.Dispatch<React.SetStateAction<VoiceOrTextDraft>>
  disabled: boolean
  /** Le titre visible (« Présentation », « Détails »), suivi de `optionalLabel`. */
  title: string
  /** « facultatif », « facultative » ; absent : rien. */
  optionalLabel?: string
  /** Sans titre visible : la vue qui l'accueille en a déjà un. */
  hideTitle?: boolean
  /** Le nom du champ et de son choix de mode, pour les lecteurs d'écran. */
  label: string
  text: {
    maxLength: number
    placeholder: string
    /** Une ligne : Entrée valide le formulaire. */
    singleLine?: boolean
  }
  voice: {
    maxDurationMs: number
    /** La consigne au-dessus du micro (« Présentez le groupe à voix haute »). */
    prompt: string
  }
  /** Au-dessus de l'enregistreur : le vocal actuel, à réécouter ou remplacer. */
  currentVoice?: React.ReactNode
}

/**
 * Dire quelque chose par écrit, ou de vive voix — l'un ou l'autre —, comme
 * on lance un tour de table. Facultatif : vide, il n'y a rien.
 *
 * Changer de mode avec un brouillon commencé demande confirmation : il est
 * alors abandonné.
 */
export function VoiceOrTextFields({
  draft,
  onChange,
  disabled,
  title,
  optionalLabel,
  hideTitle = false,
  label,
  text,
  voice,
  currentVoice,
}: VoiceOrTextFieldsProps) {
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
    else onChange({ ...EMPTY_VOICE_OR_TEXT, mode })
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h3 id={titleId} className={hideTitle ? "sr-only" : "px-1 text-sm font-medium"}>
        {title}
        {optionalLabel && <span className="font-normal text-muted-foreground"> · {optionalLabel}</span>}
      </h3>

      <ModeSwitch mode={draft.mode} onChange={requestMode} disabled={disabled} label={label} />
      <SwitchModeConfirm
        pendingMode={pendingMode}
        onConfirm={() => {
          if (pendingMode) onChange({ ...EMPTY_VOICE_OR_TEXT, mode: pendingMode })
          setPendingMode(null)
        }}
        onCancel={() => setPendingMode(null)}
      />

      <AutoHeight>
        <Swap swapKey={draft.mode}>
          {draft.mode === "text" ? (
            <EmojiTextField
              value={draft.text}
              onChange={(next) => onChange((current) => ({ ...current, text: next }))}
              maxLength={text.maxLength}
              label={label}
              placeholder={text.placeholder}
              disabled={disabled}
              singleLine={text.singleLine}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {/* Tant qu'aucun nouveau vocal n'est enregistré, l'actuel reste là, à réécouter. */}
              {!draft.take && !draft.isRecording && currentVoice}
              <VoiceTakeRecorder
                take={draft.take}
                onTakeChange={(next) => onChange((current) => ({ ...current, take: next }))}
                disabled={disabled}
                maxDurationMs={voice.maxDurationMs}
                prompt={voice.prompt}
                onRecordingChange={(isRecording) => onChange((current) => ({ ...current, isRecording }))}
              />
            </div>
          )}
        </Swap>
      </AutoHeight>
    </section>
  )
}
