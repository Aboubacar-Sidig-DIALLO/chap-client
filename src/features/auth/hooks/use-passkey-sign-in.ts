"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { authClient } from "@/lib/auth-client"
import type { AuthError } from "../lib/errors"
import { isPasskeyCancellation, isPasskeySupported } from "../lib/passkeys"

/**
 * Refus du serveur qui méritent d'être dits même quand la clé a été proposée
 * par le champ email (le reste n'est qu'une fenêtre fermée, ou remplacée par
 * le bouton).
 */
const MEANINGFUL_CODES = new Set(["PASSKEY_NOT_FOUND", "PASSKEY_NOT_ALLOWED", "BANNED_USER", "AUTHENTICATION_FAILED"])

/**
 * Clé juste, mais adresse du compte pas encore vérifiée : le serveur vient
 * d'y envoyer un code, à saisir pour ouvrir la session.
 */
const EMAIL_NOT_VERIFIED = "EMAIL_NOT_VERIFIED"

/** Prise en charge des clés d'accès, connue seulement côté navigateur. */
function usePasskeySupport() {
  return useSyncExternalStore(
    () => () => {},
    isPasskeySupported,
    () => false
  )
}

/**
 * Se connecter avec une clé d'accès : l'empreinte, le visage ou le code de
 * l'appareil, sans email à taper. Les clés de l'appareil sont aussi
 * proposées dans les suggestions du champ email (remplissage automatique,
 * là où le navigateur le permet). Un seul appel par page : mobile et grand
 * écran n'en montrent que la présentation. `enabled` : à la connexion seulement.
 */
export function usePasskeySignIn(enabled = true) {
  const isSupported = usePasskeySupport() && enabled
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)
  const [needsCode, setNeedsCode] = useState(false)

  useEffect(() => {
    if (!isSupported) return
    let isCancelled = false
    async function offerInAutofill() {
      const canAutofill = await PublicKeyCredential.isConditionalMediationAvailable?.().catch(() => false)
      if (!canAutofill || isCancelled) return
      const { error: autofillError } = await authClient.signIn.passkey({ autoFill: true })
      const code = (autofillError as AuthError | null)?.code
      if (isCancelled || !code) return
      if (code === EMAIL_NOT_VERIFIED) setNeedsCode(true)
      else if (MEANINGFUL_CODES.has(code)) setError({ code })
    }
    void offerInAutofill()
    return () => {
      isCancelled = true
    }
  }, [isSupported])

  async function signIn() {
    // Le navigateur ne peut pas : on dit pourquoi, et quoi faire, plutôt que rien.
    if (!isSupported) {
      setError({ code: window.isSecureContext ? "PASSKEY_UNSUPPORTED" : "PASSKEY_INSECURE_CONTEXT" })
      return
    }
    setIsPending(true)
    setError(null)
    const { error: signInError } = await authClient.signIn.passkey()
    // Succès : l'attente dure jusqu'à la redirection.
    if (!signInError) return
    setIsPending(false)
    if ((signInError as AuthError).code === EMAIL_NOT_VERIFIED) return setNeedsCode(true)
    if (!isPasskeyCancellation(signInError)) setError(signInError)
  }

  return {
    /** Le navigateur présente les clés (sinon, `signIn` explique pourquoi il ne peut pas). */
    isSupported,
    isPending,
    error,
    signIn,
    /** Un code envoyé par email doit vérifier l'adresse avant d'ouvrir la session. */
    needsCode,
    dismissCode: () => setNeedsCode(false),
  }
}

export type PasskeySignInState = ReturnType<typeof usePasskeySignIn>
