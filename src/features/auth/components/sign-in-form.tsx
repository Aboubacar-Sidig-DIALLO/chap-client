"use client"

import { SecurityCheckIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Reveal } from "@/components/motion/reveal"
import { type PasswordReason, useSignInForm } from "../hooks/use-sign-in-form"
import { normalizeEmail } from "../lib/validation"
import { AuthErrorMessage } from "./auth-error"
import { EmailInput } from "./auth-fields"
import { AuthSubmitButton } from "./auth-submit-button"
import { PasswordField } from "./password-field"

const ERROR_ID = "sign-in-error"

/** Pourquoi le mot de passe est demandé, dit simplement. */
const REASON_COPY: Record<PasswordReason, string> = {
  "new-device": "Nouvel appareil : saisissez votre mot de passe. Les prochaines fois, votre adresse suffira.",
  "new-here": "Première connexion de ce compte sur cet appareil : saisissez votre mot de passe. Ensuite, votre adresse suffira.",
  admin: "Compte administrateur : saisissez votre mot de passe.",
}

interface SignInFormProps {
  initialEmail: string
  /** Page où revenir une fois connecté. */
  next: string | null
  /** Appareil de confiance (d'au moins un compte) : l'email seul y est proposé. */
  isDeviceKnown: boolean
}

/**
 * Connexion : l'adresse seule sur un appareil de confiance ; ailleurs,
 * l'adresse et le mot de passe, une fois — l'appareil devient alors de confiance.
 */
export function SignInForm({ initialEmail, next, isDeviceKnown }: SignInFormProps) {
  const form = useSignInForm({ initialEmail, isDeviceKnown })
  const reason = form.passwordReason
  const describedBy = form.error ? ERROR_ID : undefined

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void form.submit()
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex w-full flex-col gap-4 text-left">
      <EmailInput
        autoFocus
        value={form.email}
        onChange={form.changeEmail}
        // Les clés d'accès de l'appareil s'invitent aussi dans les suggestions.
        autoComplete="email webauthn"
        enterKeyHint={reason ? "next" : "go"}
        aria-invalid={form.error && !reason ? true : undefined}
        aria-describedby={describedBy}
      />

      <Reveal show={reason !== null} gap={16} className="flex flex-col gap-3">
        <p role="status" className="flex gap-2.5 rounded-2xl bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
          <HugeiconsIcon icon={SecurityCheckIcon} size={18} strokeWidth={2} aria-hidden className="mt-px shrink-0 text-voice" />
          {reason && REASON_COPY[reason]}
        </p>
        <PasswordField
          label="Mot de passe"
          // Nouvel appareil : le champ est là d'emblée, l'adresse se tape d'abord.
          autoFocus={reason !== "new-device"}
          required
          value={form.password}
          onChange={form.changePassword}
          autoComplete="current-password"
          enterKeyHint="go"
          aria-invalid={form.error ? true : undefined}
          aria-describedby={describedBy}
        />
      </Reveal>

      <AuthErrorMessage id={ERROR_ID} error={form.error} email={normalizeEmail(form.email)} next={next} />

      <AuthSubmitButton
        isPending={form.isSubmitting}
        isDisabled={!form.isComplete}
        label="Se connecter"
        pendingLabel="Connexion…"
      />
    </form>
  )
}
