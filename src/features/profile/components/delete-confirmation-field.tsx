"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { PasswordField } from "@/features/auth/components/password-field"
import type { AccountConfirmation } from "@/features/auth/lib/email-only-client"
import { normalizeEmail } from "@/features/auth/lib/validation"

function confirmationOf(
  value: string,
  { email, hasPassword }: { email: string; hasPassword: boolean }
): AccountConfirmation | null {
  if (hasPassword) return value === "" ? null : { password: value }
  // Comparées normalisées des deux côtés, comme le fait le serveur.
  const typed = normalizeEmail(value)
  return typed === normalizeEmail(email) ? { email: typed } : null
}

/**
 * Ce qui confirme la suppression : le mot de passe, ou l'adresse tapée en
 * entier pour un compte créé avant les mots de passe. `payload` vaut `null`
 * tant que la confirmation n'est pas complète.
 */
export function useDeleteConfirmation({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const [value, setValue] = useState("")

  return {
    payload: confirmationOf(value, { email, hasPassword }),
    reset: () => setValue(""),
    field: { email, hasPassword, value, onChange: setValue },
  }
}

interface DeleteConfirmationFieldProps {
  email: string
  hasPassword: boolean
  value: string
  onChange: (value: string) => void
  onEdit: () => void
  disabled: boolean
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}

/** Champ de confirmation de la suppression : mot de passe, ou adresse du compte. */
export function DeleteConfirmationField({ email, hasPassword, value, onChange, onEdit, ...props }: DeleteConfirmationFieldProps) {
  function edit(next: string) {
    onChange(next)
    onEdit()
  }

  if (hasPassword) {
    return (
      <PasswordField
        label="Votre mot de passe, pour confirmer"
        value={value}
        onChange={edit}
        autoComplete="current-password"
        {...props}
      />
    )
  }
  return (
    <label className="flex flex-col gap-1.5">
      <span className="px-1 text-sm font-medium">
        Pour confirmer, tapez <span className="font-semibold">{email}</span>
      </span>
      <Input
        type="email"
        inputMode="email"
        value={value}
        onChange={(event) => edit(event.target.value)}
        placeholder={email}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="h-12 px-4 text-base sm:h-11"
        {...props}
      />
    </label>
  )
}
