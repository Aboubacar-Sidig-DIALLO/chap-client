"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"
import type { AuthError } from "../lib/errors"
import { refreshSession } from "../lib/session-signal"

/** Le temps de voir « Vérifié » avant que la page ne passe à la suite. */
const VERIFIED_PAUSE_MS = 900

/** La demande est terminée : le code ne servira plus, il faut se reconnecter. */
const REQUEST_IS_OVER = new Set(["SIGN_IN_CODE_EXPIRED", "SIGN_IN_CODE_TOO_MANY_ATTEMPTS"])

/** Un mauvais code : le champ le dit lui-même (il tremble, puis se vide). */
const WRONG_CODE = "SIGN_IN_CODE_INVALID"

/**
 * Le code reçu par email : `verify` l'envoie et dit s'il est juste (le champ
 * réagit en conséquence) ; juste, la session est ouverte, et la page passe à
 * la suite après un court instant. `resend` en demande un nouveau.
 */
export function useSignInCode() {
  const [error, setError] = useState<AuthError | null>(null)

  async function verify(code: string): Promise<boolean> {
    setError(null)
    const { error: verifyError } = await authClient.verifySignInCode({ code })
    if (!verifyError) {
      setTimeout(refreshSession, VERIFIED_PAUSE_MS)
      return true
    }
    setError(verifyError)
    return false
  }

  /** Lève l'erreur pour que le bouton « Renvoyer » affiche son échec. */
  async function resend() {
    setError(null)
    const { error: resendError } = await authClient.resendSignInCode()
    if (resendError) {
      setError(resendError)
      throw resendError
    }
  }

  return {
    verify,
    resend,
    /** Erreur à afficher sous le champ (un mauvais code, le champ le montre déjà). */
    message: error && error.code !== WRONG_CODE ? error : null,
    isOver: Boolean(error?.code && REQUEST_IS_OVER.has(error.code)),
  }
}
