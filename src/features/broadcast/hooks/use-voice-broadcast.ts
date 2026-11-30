"use client"

import { useEffect, useRef, useState } from "react"
import { uploadAttachment } from "@/features/chat/lib/attachments"
import { createId } from "@/features/chat/lib/id"
import type { VoiceRecording } from "@/features/chat/lib/voice-recording"
import { getErrorMessage } from "@/lib/api"
import { broadcastApi } from "../lib/api"
import type { VoiceBroadcastResult } from "../types"

/** Le vocal transmis au serveur, gardé pour un nouvel essai : ni renvoyé, ni reçu deux fois. */
interface Upload {
  id: string
  recording: VoiceRecording
  attachmentId: string
}

/**
 * Envoi d'un vocal à plusieurs amis : le fichier part une seule fois, puis
 * le serveur le dépose dans chaque conversation privée. Un nouvel essai
 * (réseau, ou seulement ceux chez qui il n'est pas parti) garde le même id :
 * ceux qui l'ont déjà ne le reçoivent pas une seconde fois.
 */
export function useVoiceBroadcast() {
  const [isSending, setIsSending] = useState(false)
  /** Le bilan, cumulé au fil des essais ; `null` tant que rien n'a abouti. */
  const [result, setResult] = useState<VoiceBroadcastResult | null>(null)
  /** Rien n'est parti (réseau, vocal refusé) : on peut réessayer tel quel. */
  const [error, setError] = useState<string | null>(null)
  const uploadRef = useRef<Upload | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  // Fermé pendant l'envoi : on l'annule.
  useEffect(() => () => controllerRef.current?.abort(), [])

  async function send(recording: VoiceRecording, friendIds: string[]) {
    const controller = new AbortController()
    controllerRef.current = controller
    setIsSending(true)
    setError(null)

    try {
      const upload = await uploadOnce(recording, controller.signal)
      const response = await broadcastApi.sendVoice({
        id: upload.id,
        attachmentId: upload.attachmentId,
        friendIds,
      })
      setResult((previous) => ({
        sentTo: [...new Set([...(previous?.sentTo ?? []), ...response.sentTo])],
        failed: response.failed,
      }))
    } catch (sendError) {
      if (!controller.signal.aborted) {
        setError(sendError instanceof Error ? sendError.message : getErrorMessage(sendError))
      }
    } finally {
      if (controllerRef.current === controller) setIsSending(false)
    }
  }

  /** Le vocal n'est transmis qu'une fois ; un autre enregistrement est un nouvel envoi. */
  async function uploadOnce(recording: VoiceRecording, signal: AbortSignal) {
    if (uploadRef.current?.recording === recording) return uploadRef.current

    const attachment = await uploadAttachment(recording.file, {
      signal,
      voice: { durationMs: recording.durationMs, waveform: recording.waveform },
    })
    uploadRef.current = { id: createId(), recording, attachmentId: attachment.id }
    return uploadRef.current
  }

  return { isSending, result, error, send, clearError: () => setError(null) }
}
