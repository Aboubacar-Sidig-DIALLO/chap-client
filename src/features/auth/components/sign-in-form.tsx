"use client"

import { useId, useState } from "react"
import { SecurityCheckIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AutoHeight } from "@/components/motion/auto-height"
import { Reveal } from "@/components/motion/reveal"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { type PasswordReason, useSignInForm } from "../hooks/use-sign-in-form"
import { AuthErrorMessage } from "./auth-error"
import { EmailInput } from "./auth-fields"
import { AuthSubmitButton } from "./auth-submit-button"
import { EMAIL_VERIFICATION } from "@/lib/config"
import { EmailCodeStep } from "./email-code-step"
import { PasswordField } from "./password-field"
import { PasswordResetFlow } from "./password-reset-flow"

const ERROR_ID = "sign-in-error"

/** Pourquoi le mot de passe est demandé, dit simplement (et le code qui suivra, s'il y en a un). */
const REASON_COPY: Record<PasswordReason, string> = EMAIL_VERIFICATION
  ? {
      "new-device":
        "Saisissez votre mot de passe. Un code vous sera ensuite envoyé par email, pour vérifier que c'est bien vous.",
      "new-here": "Cet appareil n'est pas de confiance pour ce compte : saisissez votre mot de passe, puis le code reçu par email.",
      admin: "Compte administrateur : saisissez votre mot de passe.",
    }
  : {
      "new-device": "Saisissez votre mot de passe.",
      "new-here": "Cet appareil n'est pas de confiance pour ce compte : saisissez votre mot de passe.",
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
 * l'adresse et le mot de passe (puis un code reçu par email, si le serveur
 * l'exige : `EMAIL_VERIFICATION`) — et, si on le
 * souhaite, « Se souvenir de cet appareil » pour ne plus avoir à le faire.
 * « Mot de passe oublié ? » ouvre, sur place, le parcours pour en choisir un
 * nouveau (`PasswordResetFlow`).
 */
export function SignInForm({ initialEmail, next, isDeviceKnown }: SignInFormProps) {
  const form = useSignInForm({ initialEmail, isDeviceKnown })
  const [isResetting, setIsResetting] = useState(false)

  return (
    <AutoHeight>
      <Swap swapKey={isResetting ? "reset" : (form.codePurpose ?? "form")}>
        {isResetting ? (
          <PasswordResetFlow initialEmail={form.cleanEmail} next={next} onCancel={() => setIsResetting(false)} />
        ) : form.codePurpose ? (
          <EmailCodeStep email={form.cleanEmail} purpose={form.codePurpose} next={next} onBack={form.backToForm} />
        ) : (
          <CredentialsForm form={form} next={next} onForgotPassword={() => setIsResetting(true)} />
        )}
      </Swap>
    </AutoHeight>
  )
}

interface CredentialsFormProps {
  form: ReturnType<typeof useSignInForm>
  next: string | null
  onForgotPassword: () => void
}

function CredentialsForm({ form, next, onForgotPassword }: CredentialsFormProps) {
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
          labelAction={<ForgotPasswordButton onClick={onForgotPassword} />}
        />
        {reason !== "admin" && (
          <RememberDeviceSwitch checked={form.rememberDevice} onCheckedChange={form.setRememberDevice} />
        )}
      </Reveal>

      <AuthErrorMessage id={ERROR_ID} error={form.error} email={form.cleanEmail} next={next} />

      <AuthSubmitButton
        isPending={form.isSubmitting}
        isDisabled={!form.isComplete}
        label="Se connecter"
        pendingLabel="Connexion…"
      />
    </form>
  )
}

/** « Se souvenir de cet appareil » : désactivé par défaut, à activer chez soi seulement. */
function RememberDeviceSwitch({
  checked,
  onCheckedChange,
}: {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  const switchId = useId()
  const hintId = useId()

  return (
    <div className="flex items-start gap-3 rounded-2xl border px-3.5 py-3">
      <label htmlFor={switchId} className="min-w-0 flex-1 cursor-pointer space-y-0.5">
        <span className="block text-sm font-medium">Se souvenir de cet appareil</span>
        <span id={hintId} className="block text-xs text-pretty text-muted-foreground">
          Ni code ni mot de passe la prochaine fois : votre adresse suffira, 90 jours au plus. Jamais sur un appareil
          partagé ou public.
        </span>
      </label>
      <Switch
        id={switchId}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-describedby={hintId}
        className="mt-0.5"
      />
    </div>
  )
}

/** À côté du libellé du mot de passe : discret, mais toujours à portée. */
function ForgotPasswordButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="link"
      size="xs"
      onClick={onClick}
      className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground"
    >
      Mot de passe oublié ?
    </Button>
  )
}
