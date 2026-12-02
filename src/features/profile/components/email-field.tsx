"use client"

import { useState } from "react"
import { Mail01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Input } from "@/components/ui/input"
import { PasswordField } from "@/features/auth/components/password-field"
import { type AuthError, getAuthErrorMessage } from "@/features/auth/lib/errors"
import { ROUTES } from "@/features/auth/lib/routes"
import { endSessionsThenGo } from "@/features/auth/lib/session-signal"
import { isValidEmail, normalizeEmail } from "@/features/auth/lib/validation"
import { authClient } from "@/lib/auth-client"
import { goToPasswordSettings, PasswordSetupNotice } from "./password-setup-notice"
import { ProfileField, ProfileFieldEditor } from "./profile-field"
import { FIELD_CLASS } from "./profile-styles"

const ERROR_ID = "email-error"
const HINT_ID = "email-hint"

interface EmailFieldProps {
  currentEmail: string
  /** Le changement se confirme avec le mot de passe ; `false` : à créer d'abord, `null` : pas encore connu. */
  hasPassword: boolean | null
}

/**
 * Adresse du compte, jamais montrée aux amis. La changer ferme toutes les
 * sessions : on se reconnecte avec la nouvelle adresse, vérifiée par un code
 * reçu par email ; d'où une confirmation (avec le mot de passe) avant d'envoyer.
 */
export function EmailField({ currentEmail, hasPassword }: EmailFieldProps) {
  const [isEditing, setIsEditing] = useState(false)

  return (
    <ProfileField
      leading={
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
          <HugeiconsIcon icon={Mail01Icon} size={20} strokeWidth={1.8} />
        </span>
      }
      label="Adresse email"
      caption="jamais visible de vos amis"
      value={currentEmail}
      isEditing={isEditing}
      onEdit={() => setIsEditing(true)}
      editor={<EmailEditor currentEmail={currentEmail} hasPassword={hasPassword} onCancel={() => setIsEditing(false)} />}
    />
  )
}

function EmailEditor({ currentEmail, hasPassword, onCancel }: EmailFieldProps & { onCancel: () => void }) {
  const [email, setEmail] = useState(currentEmail)
  const [password, setPassword] = useState("")
  const [isConfirming, setIsConfirming] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)

  const cleanEmail = normalizeEmail(email)
  const needsPasswordSetup = hasPassword === false
  const canSubmit = cleanEmail !== "" && cleanEmail !== currentEmail && !isSubmitting

  function requestChange() {
    if (!isValidEmail(cleanEmail)) {
      setError({ code: "INVALID_EMAIL" })
      return
    }
    setPassword("")
    setIsConfirming(true)
  }

  async function changeEmail() {
    setIsSubmitting(true)
    setError(null)
    // Toutes les sessions sont fermées : retour à la connexion, nouvelle adresse pré-remplie.
    const serverError = await endSessionsThenGo(
      () => authClient.changeEmail({ newEmail: cleanEmail, password }),
      `${ROUTES.signIn}?email=${encodeURIComponent(cleanEmail)}`
    )
    if (serverError) {
      setError(serverError)
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <ProfileFieldEditor
        label="Adresse email"
        errorId={ERROR_ID}
        error={error && getAuthErrorMessage(error)}
        hint={
          <span id={HINT_ID}>
            Vous serez ensuite déconnecté de tous vos appareils. À la reconnexion, un code envoyé à la nouvelle
            adresse la confirmera.
          </span>
        }
        submitLabel="Changer"
        pendingLabel="Changement…"
        isSubmitting={isSubmitting}
        canSubmit={canSubmit}
        onSubmit={requestChange}
        onCancel={onCancel}
      >
        <Input
          autoFocus
          aria-label="Nouvelle adresse email"
          type="email"
          inputMode="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            setError(null)
          }}
          onFocus={(event) => event.currentTarget.select()}
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${ERROR_ID} ${HINT_ID}` : HINT_ID}
          className={FIELD_CLASS}
        />
      </ProfileFieldEditor>

      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title="Changer d'adresse email ?"
        description={
          <>
            Vous serez déconnecté de tous vos appareils. Reconnectez-vous ensuite avec{" "}
            <strong className="font-medium text-foreground">{cleanEmail}</strong> : un code vous y sera envoyé pour la
            confirmer.
          </>
        }
        confirmLabel="Changer et me déconnecter"
        tone="default"
        isConfirmDisabled={needsPasswordSetup || password === ""}
        onConfirm={() => void changeEmail()}
      >
        {needsPasswordSetup ? (
          <PasswordSetupNotice
            action="changer d'adresse"
            onGoToPassword={() => {
              setIsConfirming(false)
              onCancel()
              goToPasswordSettings()
            }}
          />
        ) : (
          <PasswordField
            label="Votre mot de passe, pour confirmer"
            autoFocus
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
        )}
      </ConfirmDialog>
    </>
  )
}
