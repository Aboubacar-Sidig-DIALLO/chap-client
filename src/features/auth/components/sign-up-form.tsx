"use client"

import { useSignUpForm } from "../hooks/use-sign-up-form"
import { NEW_PASSWORD_HINT } from "../lib/password"
import { normalizeEmail } from "../lib/validation"
import { AuthErrorMessage } from "./auth-error"
import { EmailInput, NameInput } from "./auth-fields"
import { AuthSubmitButton } from "./auth-submit-button"
import { PasswordField } from "./password-field"

const ERROR_ID = "sign-up-error"

interface SignUpFormProps {
  initialEmail?: string
  /** Page où revenir une fois connecté, gardée en passant à la connexion. */
  next: string | null
}

/**
 * Inscription : nom ou pseudo, adresse email et mot de passe. Le compte
 * créé, on est connecté aussitôt, et cet appareil devient de confiance :
 * l'adresse seule y suffira pour revenir.
 */
export function SignUpForm({ initialEmail = "", next }: SignUpFormProps) {
  const form = useSignUpForm(initialEmail)
  const describedBy = form.error ? ERROR_ID : undefined

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void form.submit()
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex w-full flex-col gap-4 text-left">
      <NameInput autoFocus value={form.fields.name} onChange={form.setName} />
      <EmailInput
        value={form.fields.email}
        onChange={form.setEmail}
        autoComplete="email"
        enterKeyHint="next"
        aria-describedby={describedBy}
      />
      <PasswordField
        label="Mot de passe"
        required
        value={form.fields.password}
        onChange={form.setPassword}
        autoComplete="new-password"
        enterKeyHint="go"
        hint={NEW_PASSWORD_HINT}
        aria-describedby={describedBy}
      />

      <AuthErrorMessage id={ERROR_ID} error={form.error} email={normalizeEmail(form.fields.email)} next={next} />

      <AuthSubmitButton
        isPending={form.isSubmitting}
        isDisabled={!form.isComplete}
        label="Créer mon compte"
        pendingLabel="Création du compte…"
      />
    </form>
  )
}
