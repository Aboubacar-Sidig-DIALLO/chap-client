"use client"

import { useEffect, useState } from "react"
import { authClient } from "@/lib/auth-client"

/**
 * Le compte a-t-il un mot de passe ? `null` tant que le serveur n'a pas
 * répondu. Les comptes créés avant les mots de passe n'en ont pas :
 * `markSet` le note dès que l'utilisateur en a créé un.
 */
export function usePasswordStatus() {
  const [hasPassword, setHasPassword] = useState<boolean | null>(null)

  useEffect(() => {
    let isCancelled = false
    void authClient.getPasswordStatus().then(({ data }) => {
      if (!isCancelled && data) setHasPassword(data.hasPassword)
    })
    return () => {
      isCancelled = true
    }
  }, [])

  return { hasPassword, markSet: () => setHasPassword(true) }
}
