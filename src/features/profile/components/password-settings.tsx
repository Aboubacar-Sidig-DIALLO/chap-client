"use client"

import { Spinner } from "@/components/ui/spinner"
import { PasswordForm } from "./password-form"
import { SetPasswordForm } from "./set-password-form"

interface PasswordSettingsProps {
  /** `null` tant que le serveur n'a pas répondu. */
  hasPassword: boolean | null
  onPasswordSet: () => void
}

/** Réglage « Mot de passe » : le changer, ou le créer pour un compte qui n'en a pas encore. */
export function PasswordSettings({ hasPassword, onPasswordSet }: PasswordSettingsProps) {
  if (hasPassword === null) {
    return (
      <div role="status" className="flex h-24 items-center justify-center rounded-3xl border bg-card text-muted-foreground">
        <Spinner />
        <span className="sr-only">Chargement…</span>
      </div>
    )
  }
  if (!hasPassword) return <SetPasswordForm onDone={onPasswordSet} />
  return <PasswordForm />
}
