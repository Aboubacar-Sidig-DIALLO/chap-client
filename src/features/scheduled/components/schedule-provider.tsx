"use client"

import { createContext, use, useState } from "react"
import { createId } from "@/features/chat/lib/id"
import type { ChatSocket } from "@/features/chat/lib/socket"
import type { Attachment, SendOptions } from "@/features/chat/types"
import { useScheduledMessages } from "../hooks/use-scheduled-messages"
import { scheduleError } from "../lib/schedule-time"
import type { ScheduledFailure, ScheduledMessage } from "../types"

interface ScheduleContextValue {
  /** Vos messages en attente ici, du plus proche au plus lointain. */
  messages: ScheduledMessage[]
  /** Un message qui n'a pas pu partir à son heure. */
  failure: ScheduledFailure | null
  dismissFailure: () => void
  /** Heure choisie pour le prochain envoi ; `null` : il part tout de suite. */
  armedAt: Date | null
  arm: (date: Date) => void
  disarm: () => void
  /** Pourquoi le dernier envoi programmé a été refusé. */
  error: string | null
  isScheduling: boolean
  /** Confie le message au serveur pour l'heure choisie ; `true` s'il l'a accepté. */
  scheduleSend: (content: string, attachments: Attachment[], options?: SendOptions) => Promise<boolean>
  cancel: (id: string) => Promise<string | null>
  sendNow: (id: string) => Promise<string | null>
}

const ScheduleContext = createContext<ScheduleContextValue | null>(null)

export function useSchedule() {
  const context = use(ScheduleContext)
  if (!context) throw new Error("useSchedule doit être utilisé dans <ScheduleProvider>")
  return context
}

/**
 * Composant: ScheduleProvider
 * Rôle: l'envoi programmé d'une conversation — l'heure armée pour le
 * prochain envoi (texte, fichiers, selfie ou vocal) et la liste des messages
 * en attente, partagées par la saisie, le dock vocal et la liste.
 */
export function ScheduleProvider({ socket, children }: { socket: ChatSocket; children: React.ReactNode }) {
  const scheduled = useScheduledMessages(socket)
  const [armedAt, setArmedAt] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isScheduling, setIsScheduling] = useState(false)

  function arm(date: Date) {
    setArmedAt(date)
    setError(null)
  }

  function disarm() {
    setArmedAt(null)
    setError(null)
  }

  async function scheduleSend(content: string, attachments: Attachment[], options: SendOptions = {}) {
    if (!armedAt) return false
    const timeError = scheduleError(armedAt, new Date())
    if (timeError) {
      setError(timeError)
      return false
    }

    setIsScheduling(true)
    const failure = await scheduled.schedule({
      id: options.id ?? createId(),
      content,
      attachmentIds: attachments.map(({ id }) => id),
      viewOnce: options.viewOnce ?? false,
      important: options.important ?? false,
      ...(options.replyTo && { replyTo: options.replyTo }),
      ...(options.mentions?.length && { mentions: options.mentions.map(({ id }) => id) }),
      scheduledAt: armedAt.toISOString(),
    })
    setIsScheduling(false)
    setError(failure)
    return failure === null
  }

  const value: ScheduleContextValue = {
    messages: scheduled.messages,
    failure: scheduled.failure,
    dismissFailure: scheduled.dismissFailure,
    armedAt,
    arm,
    disarm,
    error,
    isScheduling,
    scheduleSend,
    cancel: scheduled.cancel,
    sendNow: scheduled.sendNow,
  }

  return <ScheduleContext value={value}>{children}</ScheduleContext>
}
