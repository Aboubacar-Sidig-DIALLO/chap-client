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
 */
export function useKnownDevice() {
  const [status, setStatus] = useState<KnownDeviceStatus>("checking")

  useEffect(() => {
    let isCancelled = false
    void authClient.getKnownDeviceStatus().then(({ data }) => {
      if (!isCancelled) setStatus(data?.isKnown === false ? "new" : "known")
    })
    return () => {
      isCancelled = true
    }
  }, [])

  return { status }
}
