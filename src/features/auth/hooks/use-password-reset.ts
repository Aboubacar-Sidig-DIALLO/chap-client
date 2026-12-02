"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"
import type { AuthError, FormIssue } from "../lib/errors"
import { passwordProblem } from "../lib/password"
import { refreshSession } from "../lib/session-signal"
import { isValidEmail, normalizeEmail } from "../lib/validation"
import type { CodeCheck } from "./use-sign-in-code"

/** L'adresse, puis le code reçu par email, puis le nouveau mot de passe. */
export type PasswordResetStep = "email" | "code" | "password"

/** La demande n'existe plus (expirée, trop d'essais) : on repart de l'adresse. */
const REQUEST_IS_GONE = new Set(["SIGN_IN_CODE_EXPIRED", "SIGN_IN_CODE_TOO_MANY_ATTEMPTS"])

const checkResetCode: CodeCheck = (code) => authClient.verifyPasswordResetCode({ code })

/**
 * « Mot de passe oublié ? » : état et envois des trois étapes. Le serveur
 * répond de la même façon que l'adresse ait un compte ou non ; le nouveau
 * mot de passe enregistré, la session s'ouvre et la page passe à la suite
 * d'elle-même (`useSession`).
 */
export function usePasswordReset(initialEmail: string) {
  const [step, setStep] = useState<PasswordResetStep>("email")
  const [email, setEmail] = useState(initialEmail)
  const [newPassword, setNewPassword] = useState("")
  const [error, setError] = useState<FormIssue | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const cleanEmail = normalizeEmail(email)

  function edit(setter: (value: string) => void) {
    return (value: string) => {
      setter(value)
      setError(null)
    }
  }

  async function requestCode() {
    if (isSubmitting || email.trim() === "") return
    if (!isValidEmail(cleanEmail)) return setError({ code: "INVALID_EMAIL" })

    setError(null)
    setIsSubmitting(true)
    const { error: serverError } = await authClient.requestPasswordResetCode({ email: cleanEmail })
    setIsSubmitting(false)
    if (serverError) return setError(serverError)
    setStep("code")
  }

  async function savePassword() {
    if (isSubmitting || newPassword === "") return
    const problem = passwordProblem(newPassword)
    if (problem) return setError({ message: problem })

    setError(null)
    setIsSubmitting(true)
    const { error: serverError } = await authClient.completePasswordReset({ newPassword })
    // Succès : le bouton reste en attente jusqu'à la redirection.
    if (!serverError) return refreshSession()

    setIsSubmitting(false)
    setError(serverError)
    const { code } = serverError as AuthError
    if (code && REQUEST_IS_GONE.has(code)) {
      setNewPassword("")
      setStep("email")
    }
  }

  return {
    step,
    email,
    cleanEmail,
    changeEmail: edit(setEmail),
    newPassword,
    changeNewPassword: edit(setNewPassword),
    error,
    isSubmitting,
    requestCode,
    savePassword,
    checkCode: checkResetCode,
    /** Code juste : place au nouveau mot de passe. */
    toPassword: () => setStep("password"),
    backToEmail: () => {
      setError(null)
      setStep("email")
    },
  }
}
