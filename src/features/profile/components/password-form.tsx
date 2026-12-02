"use client"

import { useEffect, useRef, useState } from "react"
import { Logout01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { FormError } from "@/features/auth/components/form-error"
import { PasswordField } from "@/features/auth/components/password-field"
import { type AuthError, getAuthErrorMessage } from "@/features/auth/lib/errors"
import { passwordProblem } from "@/features/auth/lib/password"
import { authClient } from "@/lib/auth-client"
import { PasswordChecklist } from "./password-checklist"
import { SavedStatus } from "./saved-status"

const ERROR_ID = "password-error"

interface PasswordFormProps {
  onSaved?: () => void
  onCancel?: () => void
  autoFocus?: boolean
}

/**
 * Changer son mot de passe. Les autres appareils sont déconnectés et perdent
 * leur confiance : une session ouverte avec l'ancien ne survit pas.
 */
export function PasswordForm({ onSaved, onCancel, autoFocus = true }: PasswordFormProps) {
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle")
  const [error, setError] = useState<AuthError | string | null>(null)
  const firstFieldRef = useRef<HTMLDivElement>(null)

  const canSave = currentPassword !== "" && newPassword !== "" && confirmation !== "" && status !== "saving"
  const isSaving = status === "saving"

  useEffect(() => {
    if (!autoFocus) return
    firstFieldRef.current?.querySelector("input")?.focus({ preventScroll: true })
  }, [autoFocus])

  function edit(setter: (value: string) => void) {
    return (value: string) => {
      setter(value)
      setStatus("idle")
      setError(null)
    }
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave) return
    const problem = passwordProblem(newPassword)
    if (problem) return setError(`Nouveau mot de passe : ${problem.toLowerCase()}`)
    if (newPassword !== confirmation) return setError("Les deux nouveaux mots de passe ne correspondent pas.")
    if (newPassword === currentPassword) return setError("Choisissez un mot de passe différent de l'actuel.")

    setStatus("saving")
    setError(null)
    const { error: serverError } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    })
    if (serverError) {
      setError(serverError)
      setStatus("idle")
      return
    }
    setCurrentPassword("")
    setNewPassword("")
    setConfirmation("")
    setStatus("saved")
    onSaved?.()
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      onKeyDown={(event) => {
        if (event.key === "Escape" && !isSaving) onCancel?.()
      }}
      className="flex flex-col gap-4"
    >
      <div ref={firstFieldRef}>
        <PasswordField
          label="Mot de passe actuel"
          value={currentPassword}
          onChange={edit(setCurrentPassword)}
          autoComplete="current-password"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-border/70 pt-4">
        <PasswordField label="Nouveau mot de passe" value={newPassword} onChange={edit(setNewPassword)} autoComplete="new-password" />
        <PasswordField
          label="Confirmez le nouveau"
          value={confirmation}
          onChange={edit(setConfirmation)}
          autoComplete="new-password"
          aria-describedby={error ? ERROR_ID : undefined}
        />
        <PasswordChecklist password={newPassword} confirmation={confirmation} />
      </div>

      <FormError id={ERROR_ID} gap={0}>
        {error && (typeof error === "string" ? error : getAuthErrorMessage(error))}
      </FormError>

      <p className="flex gap-2 rounded-2xl bg-muted/60 px-3 py-2.5 text-xs text-pretty text-muted-foreground">
        <HugeiconsIcon icon={Logout01Icon} size={14} strokeWidth={2} aria-hidden className="mt-0.5 shrink-0" />
        Les autres appareils seront déconnectés et ne seront plus de confiance.
      </p>

      <FormActions
        canSave={canSave}
        isSaving={isSaving}
        showSaved={status === "saved" && !onSaved}
        onCancel={onCancel}
      />
    </form>
  )
}

function FormActions({
  canSave,
  isSaving,
  showSaved,
  onCancel,
}: {
  canSave: boolean
  isSaving: boolean
  showSaved: boolean
  onCancel?: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <SavedStatus show={showSaved}>Modifié</SavedStatus>
      {onCancel && (
        <Button type="button" variant="ghost" disabled={isSaving} onClick={onCancel} className="h-10 rounded-full px-4">
          Annuler
        </Button>
      )}
      <Button type="submit" disabled={!canSave} className="h-10 rounded-full px-5">
        {isSaving ? (
          <>
            <Spinner /> Enregistrement…
          </>
        ) : (
          "Enregistrer"
        )}
      </Button>
    </div>
  )
}
