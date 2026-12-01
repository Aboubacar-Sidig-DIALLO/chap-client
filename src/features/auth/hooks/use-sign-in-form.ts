"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"
import type { AuthError } from "../lib/errors"
import { isValidEmail, normalizeEmail } from "../lib/validation"

/**
 * Pourquoi le mot de passe est demandé :
 * - `new-device` : cet appareil n'a encore servi à aucun compte ;
 * - `new-here` : ce compte ne s'y est jamais connecté avec son mot de passe ;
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
 * un nouvel appareil, ou dès que le serveur le réclame pour cette adresse.
 * Le serveur applique la règle de lui-même : l'interface n'en est que le reflet.
 */
export function useSignInForm({ initialEmail, isDeviceKnown }: { initialEmail: string; isDeviceKnown: boolean }) {
  const initialReason: PasswordReason | null = isDeviceKnown ? null : "new-device"
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState("")
  const [passwordReason, setPasswordReason] = useState<PasswordReason | null>(initialReason)
  const [error, setError] = useState<AuthError | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const needsPassword = passwordReason !== null
  const isComplete = email.trim() !== "" && (!needsPassword || password !== "")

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

  async function submit() {
    if (!isComplete || isSubmitting) return
    const cleanEmail = normalizeEmail(email)
    if (!isValidEmail(cleanEmail)) return setError({ code: "INVALID_EMAIL" })

    setError(null)
    setIsSubmitting(true)
    const { error } = needsPassword
      ? await authClient.signIn.email({ email: cleanEmail, password })
      : await authClient.signInWithEmail({ email: cleanEmail })
    // Succès : le bouton reste en attente jusqu'à la redirection.
    if (!error) return

    setIsSubmitting(false)
    const serverError: AuthError = error
    const reason = serverError.code ? PASSWORD_REASON_BY_CODE[serverError.code] : undefined
    if (reason) return setPasswordReason(reason)
    setError(serverError)
    if (serverError.code === "INVALID_EMAIL_OR_PASSWORD") setPassword("")
  }

  return {
    email,
    password,
    passwordReason,
    changeEmail,
    changePassword,
    error,
    isComplete,
    isSubmitting,
    submit,
  }
}
