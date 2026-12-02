"use client"

import Link from "next/link"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { useSignUpForm } from "../hooks/use-sign-up-form"
import { NEW_PASSWORD_HINT } from "../lib/password"
import { authHref, ROUTES } from "../lib/routes"
import { AuthErrorMessage } from "./auth-error"
import { EmailInput, NameInput } from "./auth-fields"
import { AuthSubmitButton } from "./auth-submit-button"
import { EmailCodeStep } from "./email-code-step"
import { PasswordField } from "./password-field"

const ERROR_ID = "sign-up-error"

interface SignUpFormProps {
  initialEmail?: string
  /** Page où revenir une fois connecté, gardée en passant à la connexion. */
  next: string | null
}

/**
 * Inscription : nom ou pseudo, adresse email et mot de passe, et l'on est
 * connecté (si le serveur vérifie l'adresse, après le code reçu par email).
 * Cet appareil n'est pas de confiance (on peut le demander à la connexion).
 */
export function SignUpForm({ initialEmail = "", next }: SignUpFormProps) {
  const form = useSignUpForm(initialEmail)
  const describedBy = form.error ? ERROR_ID : undefined

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void form.submit()
  }

  return (
    <AutoHeight>
      <Swap swapKey={form.step}>
        {form.step === "code" ? (
          <EmailCodeStep
            email={form.cleanEmail}
            purpose="sign-up"
            next={next}
            onBack={form.backToForm}
            footnote={
              <>
                Cette adresse a déjà un compte ? Aucun code n&apos;arrivera :{" "}
                <Link
                  href={authHref(ROUTES.signIn, { email: form.cleanEmail, next })}
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  connectez-vous
                </Link>
                .
              </>
            }
          />
        ) : (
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

            <AuthErrorMessage id={ERROR_ID} error={form.error} email={form.cleanEmail} next={next} />

            <AuthSubmitButton
              isPending={form.isSubmitting}
              isDisabled={!form.isComplete}
              label="Créer mon compte"
              pendingLabel="Création du compte…"
            />
          </form>
        )}
      </Swap>
    </AutoHeight>
  )
}
