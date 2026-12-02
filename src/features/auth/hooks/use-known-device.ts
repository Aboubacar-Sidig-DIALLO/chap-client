"use client"

import { useEffect, useState } from "react"
import { authClient } from "@/lib/auth-client"

/**
 * - `checking` : on demande au serveur ;
 * - `known` : appareil de confiance (d'au moins un compte), l'email suffit ;
 * - `new` : nouvel appareil, le mot de passe est demandé.
 */
export type KnownDeviceStatus = "checking" | "known" | "new"

/**
 * Ce navigateur est-il un appareil de confiance ? Le jeton reste dans un
 * cookie httpOnly : seul le serveur peut répondre. En cas d'échec, on propose
 * l'email seul : le serveur réclamera de lui-même le mot de passe.
 *
 * `forget` : « Ce n'est pas mon appareil » — il cesse d'être de confiance
 * pour tous les comptes, et le mot de passe est demandé.
 */
export function useKnownDevice() {
  const [status, setStatus] = useState<KnownDeviceStatus>("checking")
  const [isForgetting, setIsForgetting] = useState(false)

  useEffect(() => {
    let isCancelled = false
    void authClient.getKnownDeviceStatus().then(({ data }) => {
      if (!isCancelled) setStatus(data?.isKnown === false ? "new" : "known")
    })
    return () => {
      isCancelled = true
    }
  }, [])

  async function forget() {
    setIsForgetting(true)
    const { error } = await authClient.clearKnownDevice()
    setIsForgetting(false)
    if (!error) setStatus("new")
    return error
  }

  return { status, forget, isForgetting }
}
