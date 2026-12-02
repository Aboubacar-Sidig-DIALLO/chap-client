"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"
import type { FormIssue } from "../lib/errors"
import { passwordProblem } from "../lib/password"
import { isValidEmail, normalizeEmail, normalizeName } from "../lib/validation"

/**
 * État et envoi du formulaire d'inscription : nom, email et mot de passe.
 * Le compte créé, un code part à l'adresse (`step: "code"`) ; une fois
 * saisi, la session s'ouvre, et la page redirige d'elle-même dès que
 * `useSession` la voit.
 *
 * Le serveur répond de la même façon si l'adresse a déjà un compte (il ne le
 * révèle pas) : son titulaire en est prévenu par email, et aucun code n'arrive.
 */
export function useSignUpForm(initialEmail: string) {
  const [name, setName] = useState("")
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState("")
  const [error, setError] = useState<FormIssue | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [step, setStep] = useState<"form" | "code">("form")

  const isComplete = name.trim() !== "" && email.trim() !== "" && password !== ""
  const cleanEmail = normalizeEmail(email)

  function edit(setter: (value: string) => void) {
    return (value: string) => {
      setter(value)
      setError(null)
    }
  }

  /** Problème de saisie, vérifié avant d'appeler le serveur (qui vérifie aussi). */
  function inputProblem(): FormIssue | null {
    if (!isValidEmail(cleanEmail)) return { code: "INVALID_EMAIL" }
    const problem = passwordProblem(password)
    return problem ? { message: `Mot de passe : ${problem.toLowerCase()}` } : null
  }

  async function submit() {
    if (!isComplete || isSubmitting) return
    const problem = inputProblem()
    if (problem) return setError(problem)

    setError(null)
    setIsSubmitting(true)
    const { error: serverError } = await authClient.signUp.email({
      name: normalizeName(name),
      email: cleanEmail,
      password,
    })
    setIsSubmitting(false)
    if (serverError) return setError(serverError)
    setStep("code")
  }

  return {
    step,
    cleanEmail,
    fields: { name, email, password },
    setName: edit(setName),
    setEmail: edit(setEmail),
    setPassword: edit(setPassword),
    error,
    isComplete,
    isSubmitting,
    submit,
    backToForm: () => setStep("form"),
  }
}
