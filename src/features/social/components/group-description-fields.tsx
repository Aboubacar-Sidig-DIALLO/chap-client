"use client"

import { GROUP_DESCRIPTION_MAX_LENGTH, GROUP_VOICE_DESCRIPTION_MAX_MS } from "../lib/config"
import type { GroupPresentationInput } from "../types"
import {
  EMPTY_VOICE_OR_TEXT,
  hasVoiceToUpload,
  uploadDraftVoice,
  type VoiceOrTextDraft,
  VoiceOrTextFields,
} from "./voice-or-text-fields"

/** La présentation en préparation : écrite ou dite — l'une ou l'autre, tenue par le formulaire. */
export type DescriptionDraft = VoiceOrTextDraft

export const EMPTY_DESCRIPTION: DescriptionDraft = EMPTY_VOICE_OR_TEXT

export { hasVoiceToUpload }

/**
 * Ce que le brouillon devient pour l'API : le texte, ou le vocal (envoyé
 * ici même) ; vide, aucune présentation. Lève l'erreur d'envoi du vocal.
 */
export async function toPresentation(draft: DescriptionDraft): Promise<GroupPresentationInput> {
  if (draft.mode === "text") return { description: draft.text.trim() || null, voiceAttachmentId: null }
  return { description: null, voiceAttachmentId: await uploadDraftVoice(draft) }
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
 * Présenter le groupe, à sa création ou ensuite : par écrit, ou de vive voix
 * (« Ici, on organise le foot du dimanche ! ») — l'un ou l'autre. Les
 * invités la lisent ou l'écoutent avant d'accepter.
 */
export function GroupDescriptionFields(props: GroupDescriptionFieldsProps) {
  return (
    <VoiceOrTextFields
      {...props}
      title="Présentation"
      optionalLabel="facultative"
      label="Présentation du groupe"
      text={{
        maxLength: GROUP_DESCRIPTION_MAX_LENGTH,
        placeholder: "À quoi sert ce groupe ? Ex. Le foot du dimanche…",
        singleLine: true,
      }}
      voice={{ maxDurationMs: GROUP_VOICE_DESCRIPTION_MAX_MS, prompt: "Présentez le groupe à voix haute" }}
    />
  )
}
