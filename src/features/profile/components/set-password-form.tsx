"use client"

import { useState } from "react"
import { SecurityCheckIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { FormError } from "@/features/auth/components/form-error"
import { PasswordField } from "@/features/auth/components/password-field"
import { type FormIssue, getFormIssueMessage } from "@/features/auth/lib/errors"
import { NEW_PASSWORD_HINT, passwordProblem } from "@/features/auth/lib/password"
import { authClient } from "@/lib/auth-client"
import { FORM_CARD_CLASS } from "./profile-styles"

const ERROR_ID = "set-password-error"

/**
 * Premier mot de passe d'un compte créé avant les mots de passe. Sans lui,
 * se connecter sur un nouvel appareil n'est possible qu'avec une clé d'accès
 * ou un QR code.
 */
export function SetPasswordForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState<FormIssue | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (password === "" || isSaving) return
    const problem = passwordProblem(password)
    if (problem) return setError({ message: problem })

    setIsSaving(true)
    setError(null)
    const { error: serverError } = await authClient.setAccountPassword({ newPassword: password })
    setIsSaving(false)
    if (serverError) return setError(serverError)
    onDone()
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={FORM_CARD_CLASS}>
      <p className="flex gap-2.5 rounded-2xl border border-voice/20 bg-voice/8 px-3.5 py-2.5 text-sm">
        <HugeiconsIcon icon={SecurityCheckIcon} size={18} strokeWidth={2} aria-hidden className="mt-px shrink-0 text-voice" />
        Créez votre mot de passe : il vous sera demandé une fois sur chaque nouvel appareil. Ensuite, votre adresse y
        suffira.
      </p>
      <PasswordField
        label="Nouveau mot de passe"
        value={password}
        onChange={(value) => {
          setPassword(value)
          setError(null)
        }}
        autoComplete="new-password"
        hint={NEW_PASSWORD_HINT}
        aria-describedby={error ? ERROR_ID : undefined}
      />
      <FormError id={ERROR_ID} gap={12}>
        {error && getFormIssueMessage(error)}
      </FormError>
      <div className="flex justify-end">
        <Button type="submit" disabled={password === "" || isSaving} className="h-10 rounded-full px-5">
          {isSaving ? (
            <>
              <Spinner /> Enregistrement…
            </>
          ) : (
            "Créer le mot de passe"
          )}
        </Button>
      </div>
    </form>
  )
}
