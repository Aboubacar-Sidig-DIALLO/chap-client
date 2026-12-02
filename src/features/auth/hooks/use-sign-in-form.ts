"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"
import type { AuthError } from "../lib/errors"
import { TRUST_DEVICE_HEADERS } from "../lib/known-device-client"
import { SIGN_IN_CODE_PURPOSE_BY_ERROR, type SignInCodePurpose } from "../lib/sign-in-code-client"
import { isValidEmail, normalizeEmail } from "../lib/validation"

/**
 * Pourquoi le mot de passe est demandé :
 * - `new-device` : cet appareil n'est de confiance pour aucun compte ;
 * - `new-here` : il ne l'est pas (ou plus) pour ce compte ;
 * - `admin` : un administrateur le saisit toujours.
 */
export type PasswordReason = "new-device" | "new-here" | "admin"

/** Réponses du serveur à l'email seul qui demandent le mot de passe. */
const PASSWORD_REASON_BY_CODE: Record<string, PasswordReason> = {
  DEVICE_NOT_RECOGNIZED: "new-here",
  PASSWORD_REQUIRED: "admin",
}

/**
 * État et envoi du formulaire de connexion. Sur un appareil de confiance,
 * l'adresse seule suffit ; sinon, le mot de passe est demandé — d'emblée sur
 * un nouvel appareil, ou dès que le serveur le réclame pour cette adresse —
 * avec, au choix, « Se souvenir de cet appareil » (désactivé par défaut).
 *
 * Mot de passe juste depuis un appareil inconnu, ou adresse pas encore
 * vérifiée : le serveur envoie un code par email, et l'on passe à l'étape du
 * code (`codePurpose`), qui ouvre la session. Le serveur applique les règles
 * de lui-même : l'interface n'en est que le reflet.
 */
export function useSignInForm({ initialEmail, isDeviceKnown }: { initialEmail: string; isDeviceKnown: boolean }) {
  const initialReason: PasswordReason | null = isDeviceKnown ? null : "new-device"
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState("")
  const [rememberDevice, setRememberDevice] = useState(false)
  const [passwordReason, setPasswordReason] = useState<PasswordReason | null>(initialReason)
  const [error, setError] = useState<AuthError | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [codePurpose, setCodePurpose] = useState<SignInCodePurpose | null>(null)

  const needsPassword = passwordReason !== null
  const isComplete = email.trim() !== "" && (!needsPassword || password !== "")
  const cleanEmail = normalizeEmail(email)

  /** Autre adresse, autre compte : sur un appareil de confiance, on repart de l'email seul. */
  function changeEmail(value: string) {
    setEmail(value)
    setError(null)
    if (passwordReason === initialReason) return
    setPasswordReason(initialReason)
    setPassword("")
  }

  function changePassword(value: string) {
    setPassword(value)
    setError(null)
  }

  /** Une tentative de connexion ; son erreur, ou `null`. Le succès ouvre la session. */
  async function signIn(): Promise<AuthError | null> {
    const { error: serverError } = needsPassword
      ? await authClient.signIn.email({
          email: cleanEmail,
          password,
          // Un administrateur n'est jamais reconnu par son appareil : inutile de le demander.
          fetchOptions: rememberDevice && passwordReason !== "admin" ? { headers: TRUST_DEVICE_HEADERS } : undefined,
        })
      : await authClient.signInWithEmail({ email: cleanEmail })
    return serverError
  }

  async function submit() {
    if (!isComplete || isSubmitting) return
    if (!isValidEmail(cleanEmail)) return setError({ code: "INVALID_EMAIL" })

    setError(null)
    setIsSubmitting(true)
    const serverError = await signIn()
    // Succès : le bouton reste en attente jusqu'à la redirection.
    if (!serverError) return

    setIsSubmitting(false)
    const purpose = serverError.code ? SIGN_IN_CODE_PURPOSE_BY_ERROR[serverError.code] : undefined
    if (purpose) return setCodePurpose(purpose)
    const reason = serverError.code ? PASSWORD_REASON_BY_CODE[serverError.code] : undefined
    if (reason) return setPasswordReason(reason)
    setError(serverError)
    if (serverError.code === "INVALID_EMAIL_OR_PASSWORD") setPassword("")
  }

  return {
    /** `null` : le formulaire ; sinon, l'étape du code, et pourquoi. */
    codePurpose,
    email,
    cleanEmail,
    password,
    passwordReason,
    rememberDevice,
    setRememberDevice,
    changeEmail,
    changePassword,
    error,
    isComplete,
    isSubmitting,
    submit,
    backToForm: () => setCodePurpose(null),
  }
}
