"use client"

import { useState } from "react"
import { getErrorMessage } from "@/lib/api"
import { socialApi } from "../lib/api"

/**
 * Garder (ou ne plus garder) un lien tempo avec `userId`. Le serveur
 * prévient ensuite vos écrans (`social:changed`, `conversation:updated`) :
 * listes et conversation se mettent à jour d'elles-mêmes.
 */
export function useFriendshipKeep(userId: string) {
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function setKept(kept: boolean) {
    setIsPending(true)
    setError(null)
    try {
      await socialApi.setFriendKept(userId, kept)
    } catch (keepError) {
      setError(getErrorMessage(keepError))
    } finally {
      setIsPending(false)
    }
  }

  return { setKept, isPending, error }
}
