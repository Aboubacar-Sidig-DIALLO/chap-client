"use client"

import { useEffect, useRef, useState } from "react"
import { uploadAttachment } from "@/features/chat/lib/attachments"
import { createId } from "@/features/chat/lib/id"
import type { VoiceRecording } from "@/features/chat/lib/voice-recording"
import { getErrorMessage } from "@/lib/api"
import { broadcastApi } from "../lib/api"
import type { Announcement, BroadcastResult } from "../types"

/**
 * L'annonce en cours d'envoi, gardée pour un nouvel essai : même id (personne
 * ne la reçoit deux fois), et un vocal qui n'est transmis qu'une fois.
 */
interface Pending {
  /** Le vocal enregistré, ou le texte : une autre annonce est un nouvel envoi. */
  source: VoiceRecording | string
  id: string
  /** Le vocal, une fois transmis au serveur. */
  attachmentId?: string
}

function sourceOf(announcement: Announcement) {
  return announcement.kind === "voice" ? announcement.recording : announcement.content
}

/**
 * Envoi d'une annonce (vocale ou écrite) à plusieurs amis : le serveur la
 * dépose dans chaque conversation privée. Un nouvel essai (réseau, ou
 * seulement ceux chez qui elle n'est pas partie) garde le même id : ceux qui
 * l'ont déjà ne la reçoivent pas une seconde fois.
 */
export function useBroadcast() {
  const [isSending, setIsSending] = useState(false)
  /** Le bilan, cumulé au fil des essais ; `null` tant que rien n'a abouti. */
  const [result, setResult] = useState<BroadcastResult | null>(null)
  /** Rien n'est parti (réseau, annonce refusée) : on peut réessayer tel quel. */
  const [error, setError] = useState<string | null>(null)
  const pendingRef = useRef<Pending | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  // Fermé pendant l'envoi : on l'annule.
  useEffect(() => () => controllerRef.current?.abort(), [])

  async function send(announcement: Announcement, friendIds: string[]) {
    const controller = new AbortController()
    controllerRef.current = controller
    setIsSending(true)
    setError(null)

    try {
      const response = await post(announcement, friendIds, controller.signal)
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

  async function post(announcement: Announcement, friendIds: string[], signal: AbortSignal) {
    const source = sourceOf(announcement)
    if (pendingRef.current?.source !== source) pendingRef.current = { source, id: createId() }
    const pending = pendingRef.current

    if (announcement.kind === "text") {
      return broadcastApi.sendText({ id: pending.id, friendIds, content: announcement.content })
    }

    // Le vocal n'est transmis qu'une fois, même si l'on réessaie.
    if (!pending.attachmentId) {
      const { recording } = announcement
      const attachment = await uploadAttachment(recording.file, {
        signal,
        voice: { durationMs: recording.durationMs, waveform: recording.waveform },
      })
      pending.attachmentId = attachment.id
    }
    return broadcastApi.sendVoice({ id: pending.id, friendIds, attachmentId: pending.attachmentId })
  }

  return { isSending, result, error, send, clearError: () => setError(null) }
}
