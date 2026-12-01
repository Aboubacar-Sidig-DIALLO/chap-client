"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"
import type { FormIssue } from "../lib/errors"
import { passwordProblem } from "../lib/password"
import { isValidEmail, normalizeEmail, normalizeName } from "../lib/validation"

/**
 * État et envoi du formulaire d'inscription : nom, email et mot de passe.
 * Le compte créé, la session est ouverte aussitôt (côté serveur) ; la page
 * redirige d'elle-même dès que `useSession` la voit.
 */
export function useSignUpForm(initialEmail: string) {
  const [name, setName] = useState("")
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState("")
  const [error, setError] = useState<FormIssue | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isComplete = name.trim() !== "" && email.trim() !== "" && password !== ""

  function edit(setter: (value: string) => void) {
    return (value: string) => {
      setter(value)
      setError(null)
    }
  }

  /** Problème de saisie, vérifié avant d'appeler le serveur (qui vérifie aussi). */
  function inputProblem(): FormIssue | null {
    if (!isValidEmail(normalizeEmail(email))) return { code: "INVALID_EMAIL" }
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
      email: normalizeEmail(email),
      password,
    })
    if (!serverError) return
    setError(serverError)
    setIsSubmitting(false)
  }

  return {
    fields: { name, email, password },
    setName: edit(setName),
    setEmail: edit(setEmail),
    setPassword: edit(setPassword),
    error,
    isComplete,
    isSubmitting,
    submit,
  }
}
