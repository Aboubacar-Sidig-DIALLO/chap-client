"use client"

import { useEffect, useState } from "react"
import { UserIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Input } from "@/components/ui/input"
import { type AuthError, getAuthErrorMessage } from "@/features/auth/lib/errors"
import { MAX_NAME_LENGTH, normalizeName } from "@/features/auth/lib/validation"
import type { SessionUser } from "@/features/auth/components/session-gate"
import { authClient } from "@/lib/auth-client"
import { ProfileField, ProfileFieldEditor } from "./profile-field"
import { FIELD_CLASS } from "./profile-styles"

const ERROR_ID = "name-error"
/** La coche « enregistré » redevient un crayon au bout de ce délai. */
const SAVED_FEEDBACK_MS = 2500

/**
 * Nom ou pseudo : ce que voient les amis. Better Auth met la
 * session à jour ; le serveur prévient les amis, dont les listes affichent
 * aussitôt le nouveau nom.
 */
export function NameField({ user }: { user: SessionUser }) {
  const [isEditing, setIsEditing] = useState(false)
  const [isSaved, setIsSaved] = useState(false)

  useEffect(() => {
    if (!isSaved) return
    const timeout = setTimeout(() => setIsSaved(false), SAVED_FEEDBACK_MS)
    return () => clearTimeout(timeout)
  }, [isSaved])

  return (
    <ProfileField
      leading={
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
          <HugeiconsIcon icon={UserIcon} size={20} strokeWidth={1.8} />
        </span>
      }
      label="Nom ou pseudo"
      caption="visible par vos amis"
      value={user.name}
      isEditing={isEditing}
      isSaved={isSaved}
      onEdit={() => {
        setIsSaved(false)
        setIsEditing(true)
      }}
      editor={
        <NameEditor
          currentName={user.name}
          onCancel={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false)
            setIsSaved(true)
          }}
        />
      }
    />
  )
}

interface NameEditorProps {
  currentName: string
  onCancel: () => void
  onSaved: () => void
}

function NameEditor({ currentName, onCancel, onSaved }: NameEditorProps) {
  const [name, setName] = useState(currentName)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)

  const cleanName = normalizeName(name)
  const canSave = cleanName !== "" && cleanName !== currentName && !isSaving

  async function save() {
    setIsSaving(true)
    setError(null)
    const { error: serverError } = await authClient.updateUser({ name: cleanName })
    if (serverError) {
      setError(serverError)
      setIsSaving(false)
      return
    }
    onSaved()
  }

  return (
    <ProfileFieldEditor
      label="Nom ou pseudo"
      errorId={ERROR_ID}
      error={error && getAuthErrorMessage(error)}
      submitLabel="Enregistrer"
      pendingLabel="Enregistrement…"
      isSubmitting={isSaving}
      canSubmit={canSave}
      onSubmit={() => void save()}
      onCancel={onCancel}
    >
      <Input
        autoFocus
        aria-label="Nom ou pseudo"
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          setError(null)
        }}
        onFocus={(event) => event.currentTarget.select()}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="nickname"
        autoCapitalize="words"
        enterKeyHint="done"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? ERROR_ID : undefined}
        className={FIELD_CLASS}
      />
    </ProfileFieldEditor>
  )
}
