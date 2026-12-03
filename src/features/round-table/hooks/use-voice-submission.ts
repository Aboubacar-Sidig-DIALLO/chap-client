"use client"

import { useEffect, useState } from "react"
import type { Take } from "@/features/chat/components/voice-take-recorder"
import { uploadAttachment } from "@/features/chat/lib/attachments"
import type { Attachment } from "@/features/chat/types"

/**
 * Un vocal à préparer (enregistrer, réécouter, reprendre…) puis à envoyer :
 * la prise gardée le temps de la feuille, son envoi, et l'erreur à afficher.
 *
 * `onSubmit` reçoit le vocal déjà envoyé au serveur ; il renvoie l'erreur à
 * afficher, ou `null` si c'est fait.
 */
export function useVoiceSubmission(onSubmit: (attachment: Attachment) => Promise<string | null> | string | null) {
  const [take, setTake] = useState<Take | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Le vocal réécouté ne reste en mémoire que le temps de la feuille.
  useEffect(() => {
    if (take) return () => URL.revokeObjectURL(take.url)
  }, [take])

  /** Envoie la prise ; `true` si tout est parti. */
  async function submit(): Promise<boolean> {
    if (!take || isSending) return false
    setIsSending(true)
    setError(null)
    try {
      const { file, durationMs, waveform } = take.recording
      const attachment = await uploadAttachment(file, { voice: { durationMs, waveform } })
      const failure = await onSubmit(attachment)
      setError(failure)
      return failure === null
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "L'envoi a échoué. Réessayez.")
      return false
    } finally {
      setIsSending(false)
    }
  }

  return {
    take,
    setTake: (next: Take | null) => {
      setError(null)
      setTake(next)
    },
    isSending,
    error,
    submit,
  }
}
