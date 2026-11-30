"use client"

import { useEffect, useState } from "react"
import type { ConnectedDevice } from "@/features/auth/lib/devices-client"
import type { AuthError } from "@/features/auth/lib/errors"
import { usePageVisible } from "@/features/chat/hooks/use-page-visible"
import { authClient } from "@/lib/auth-client"

/** La liste se met à jour d'elle-même à ce rythme, page visible (« en ligne », « il y a 2 min »). */
const REFRESH_MS = 30 * 1000

/**
 * Les appareils connectés au compte, et de quoi les déconnecter. Une
 * déconnexion s'affiche aussitôt (la ligne s'efface) ; si le serveur la
 * refuse, la liste est relue et l'erreur dite.
 */
export function useConnectedDevices() {
  const [devices, setDevices] = useState<ConnectedDevice[] | null>(null)
  const [error, setError] = useState<AuthError | null>(null)
  /** Incrémenté pour relire la liste tout de suite. */
  const [round, setRound] = useState(0)
  const isVisible = usePageVisible()

  useEffect(() => {
    if (!isVisible) return
    let isCancelled = false
    async function load() {
      const { data, error: loadError } = await authClient.listDevices()
      if (isCancelled) return
      if (data) setDevices(data)
      else setError(loadError as AuthError)
    }
    void load()
    const interval = setInterval(() => void load(), REFRESH_MS)
    return () => {
      isCancelled = true
      clearInterval(interval)
    }
  }, [isVisible, round])

  /** Exécute une déconnexion, en effaçant d'avance les appareils concernés. */
  async function revokeWhere(isRevoked: (device: ConnectedDevice) => boolean, request: () => Promise<{ error: unknown }>) {
    setError(null)
    setDevices((current) => current?.filter((device) => !isRevoked(device)) ?? null)
    const { error: revokeError } = await request()
    if (!revokeError) return
    setError(revokeError as AuthError)
    setRound((current) => current + 1)
  }

  return {
    /** `null` tant que la liste n'est pas arrivée. */
    devices,
    error,
    revoke: (id: string) => revokeWhere((device) => device.id === id, () => authClient.revokeDevice({ id })),
    revokeOthers: () => revokeWhere((device) => !device.isCurrent, () => authClient.revokeOtherDevices()),
  }
}
