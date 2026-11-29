"use client"

import { useEffect, useState } from "react"
import { listen, type ChatSocket } from "@/features/chat/lib/socket"
import { ACK_TIMEOUT_MS, ACTION_FAILED, settle } from "@/features/chat/lib/socket-ack"
import type { ScheduledFailure, ScheduledMessage, SchedulePayload } from "../types"

/**
 * Hook: useScheduledMessages
 * Rôle: vos messages programmés dans la conversation, tenus à jour par le
 * serveur (qui seul les garde, en mémoire), et les actions pour en programmer,
 * en annuler ou en envoyer un tout de suite. Chaque action résout une erreur
 * à afficher, ou `null`.
 */
export function useScheduledMessages(socket: ChatSocket) {
  const [messages, setMessages] = useState<ScheduledMessage[]>([])
  const [failure, setFailure] = useState<ScheduledFailure | null>(null)

  // Attaché avant la connexion (ouverte par le parent) : la liste arrive dès la poignée de main.
  useEffect(
    () => listen(socket, { "scheduled:list": setMessages, "scheduled:failed": setFailure }),
    [socket]
  )

  function schedule(payload: SchedulePayload) {
    return new Promise<string | null>((resolve) => {
      socket.timeout(ACK_TIMEOUT_MS).emit("message:schedule", payload, (timeout, response) =>
        resolve(timeout ? ACTION_FAILED : response.ok ? null : response.error)
      )
    })
  }

  function cancel(id: string) {
    return new Promise<string | null>((resolve) => {
      socket.timeout(ACK_TIMEOUT_MS).emit("scheduled:cancel", id, settle(resolve))
    })
  }

  function sendNow(id: string) {
    return new Promise<string | null>((resolve) => {
      socket.timeout(ACK_TIMEOUT_MS).emit("scheduled:send-now", id, settle(resolve))
    })
  }

  return { messages, failure, dismissFailure: () => setFailure(null), schedule, cancel, sendNow }
}
