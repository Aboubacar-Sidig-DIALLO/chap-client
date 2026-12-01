"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { PasswordField } from "@/features/auth/components/password-field"
import { MIN_PASSWORD_LENGTH, passwordProblem } from "@/features/auth/lib/password"
import { AdminActionError } from "../lib/api"
import type { AdminUser } from "../types"
import { AdminSheet, FormError } from "./admin-sheet"

interface AdminPasswordDialogProps {
  user: AdminUser
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (password: string) => Promise<unknown>
}

/** Nouveau mot de passe d'un compte (oubli, compromission), choisi ou généré. */
export function AdminPasswordDialog({ user, open, onOpenChange, onSubmit }: AdminPasswordDialogProps) {
  return (
    <AdminSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Nouveau mot de passe pour ${user.name}`}
      description="L'ancien ne fonctionnera plus : ses sessions se ferment et ses appareils devront le saisir de nouveau. Transmettez-le de façon sûre."
    >
      <PasswordForm onSubmit={onSubmit} onDone={() => onOpenChange(false)} />
    </AdminSheet>
  )
}

interface PasswordFormProps {
  onSubmit: (password: string) => Promise<unknown>
  onDone: () => void
}

function PasswordForm({ onSubmit, onDone }: PasswordFormProps) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    const problem = passwordProblem(password)
    if (problem) return setError(problem)

    setIsSaving(true)
    setError(null)
    try {
      await onSubmit(password)
      onDone()
    } catch (submitError) {
      setError(submitError instanceof AdminActionError ? submitError.message : "L'enregistrement a échoué.")
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <PasswordField
        label="Mot de passe"
        autoFocus
        canGenerate
        value={password}
        onChange={(value) => {
          setPassword(value)
          setError(null)
        }}
        autoComplete="new-password"
        hint={`Au moins ${MIN_PASSWORD_LENGTH} caractères. Il pourra le changer dans son profil.`}
      />
      <FormError message={error} />
      <Button type="submit" size="lg" disabled={password === "" || isSaving} className="h-12 text-base sm:h-11">
        {isSaving && <Spinner />}
        Enregistrer le mot de passe
      </Button>
    </form>
  )
}
