"use client"

import { ArrowLeft01Icon, ResetPasswordIcon, SecurityCheckIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { usePasswordReset } from "../hooks/use-password-reset"
import { NEW_PASSWORD_HINT } from "../lib/password"
import { AuthErrorMessage } from "./auth-error"
import { EmailInput } from "./auth-fields"
import { AuthSubmitButton } from "./auth-submit-button"
import { EmailCodeStep } from "./email-code-step"
import { PasswordField } from "./password-field"

const ERROR_ID = "password-reset-error"

interface PasswordResetFlowProps {
  /** Adresse déjà saisie sur le formulaire de connexion. */
  initialEmail: string
  /** Page où revenir une fois connecté. */
  next: string | null
  /** Retour au formulaire de connexion. */
  onCancel: () => void
}

/**
 * « Mot de passe oublié ? », sans quitter la page : l'adresse, le code reçu
 * par email (le même champ qu'à la connexion), puis le nouveau mot de passe,
 * qui ouvre la session. Toutes les autres sessions sont alors fermées, et
 * les appareils de confiance oubliés : l'étape le dit avant d'enregistrer.
 */
export function PasswordResetFlow({ initialEmail, next, onCancel }: PasswordResetFlowProps) {
  const reset = usePasswordReset(initialEmail)
  const describedBy = reset.error ? ERROR_ID : undefined

  function submitWith(action: () => Promise<void>) {
    return (event: React.SubmitEvent<HTMLFormElement>) => {
      event.preventDefault()
      void action()
    }
  }

  return (
    <Swap swapKey={reset.step}>
      {reset.step === "code" ? (
        <EmailCodeStep
          email={reset.cleanEmail}
          purpose="reset-password"
          next={next}
          onBack={reset.backToEmail}
          check={reset.checkCode}
          onVerified={reset.toPassword}
        />
      ) : reset.step === "password" ? (
        <form onSubmit={submitWith(reset.savePassword)} noValidate className="flex w-full flex-col gap-4 text-left">
          <Notice icon={SecurityCheckIcon}>
            Code vérifié. Choisissez votre nouveau mot de passe : par sécurité, vos autres appareils seront déconnectés
            et ne seront plus de confiance.
          </Notice>
          {/* Pour que le gestionnaire de mots de passe sache à quel compte l'associer. */}
          <input type="email" name="username" autoComplete="username" value={reset.cleanEmail} readOnly hidden />
          <PasswordField
            label="Nouveau mot de passe"
            autoFocus
            required
            value={reset.newPassword}
            onChange={reset.changeNewPassword}
            autoComplete="new-password"
            enterKeyHint="go"
            hint={NEW_PASSWORD_HINT}
            aria-invalid={reset.error ? true : undefined}
            aria-describedby={describedBy}
          />
          <AuthErrorMessage id={ERROR_ID} error={reset.error} email={reset.cleanEmail} next={next} />
          <AuthSubmitButton
            isPending={reset.isSubmitting}
            isDisabled={reset.newPassword === ""}
            label="Enregistrer et me connecter"
            pendingLabel="Enregistrement…"
          />
        </form>
      ) : (
        <form onSubmit={submitWith(reset.requestCode)} noValidate className="flex w-full flex-col gap-4 text-left">
          <Notice icon={ResetPasswordIcon}>
            Mot de passe oublié ? Saisissez l&apos;adresse de votre compte : vous y recevrez un code pour en choisir un
            nouveau.
          </Notice>
          <EmailInput
            autoFocus
            value={reset.email}
            onChange={reset.changeEmail}
            autoComplete="email"
            enterKeyHint="send"
            aria-invalid={reset.error ? true : undefined}
            aria-describedby={describedBy}
          />
          <AuthErrorMessage id={ERROR_ID} error={reset.error} email={reset.cleanEmail} next={next} />
          <AuthSubmitButton
            isPending={reset.isSubmitting}
            isDisabled={reset.email.trim() === ""}
            label="Recevoir un code"
            pendingLabel="Envoi…"
          />
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="self-center">
            <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} data-icon="inline-start" />
            Retour à la connexion
          </Button>
        </form>
      )}
    </Swap>
  )
}

/** Ce que fait l'étape, dit en une phrase. */
function Notice({ icon, children }: { icon: IconSvgElement; children: React.ReactNode }) {
  return (
    <p role="status" className="flex gap-2.5 rounded-2xl bg-muted px-3.5 py-2.5 text-sm text-pretty text-muted-foreground">
      <HugeiconsIcon icon={icon} size={18} strokeWidth={2} aria-hidden className="mt-px shrink-0 text-voice" />
      {children}
    </p>
  )
}
