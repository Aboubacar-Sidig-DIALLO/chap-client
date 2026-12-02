"use client"

import { useEffect, useState } from "react"
import type { AuthError } from "@/features/auth/lib/errors"
import type { TrustedDevice } from "@/features/auth/lib/known-device-client"
import { usePageVisible } from "@/features/chat/hooks/use-page-visible"
import { authClient } from "@/lib/auth-client"

/**
 * Les appareils de confiance du compte, et de quoi en oublier un. L'oubli
 * s'affiche aussitôt (la ligne s'efface) ; si le serveur le refuse, la liste
 * est relue et l'erreur dite. Relue aussi au retour sur la page.
 */
export function useTrustedDevices() {
  const [devices, setDevices] = useState<TrustedDevice[] | null>(null)
  const [error, setError] = useState<AuthError | null>(null)
  /** Incrémenté pour relire la liste tout de suite. */
  const [round, setRound] = useState(0)
  const isVisible = usePageVisible()

  useEffect(() => {
    if (!isVisible) return
    let isCancelled = false
    void authClient.listTrustedDevices().then(({ data, error: loadError }) => {
      if (isCancelled) return
      if (data) setDevices(data)
      else setError(loadError as AuthError)
    })
    return () => {
      isCancelled = true
    }
  }, [isVisible, round])

  async function forget(id: string) {
    setError(null)
    setDevices((current) => current?.filter((device) => device.id !== id) ?? null)
    const { error: forgetError } = await authClient.forgetTrustedDevice({ id })
    if (!forgetError) return
    setError(forgetError as AuthError)
    setRound((current) => current + 1)
  }

  return {
    /** `null` tant que la liste n'est pas arrivée. */
    devices,
    error,
    forget,
  }
}
