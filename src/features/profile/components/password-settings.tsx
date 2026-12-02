"use client"

import { useEffect, useState } from "react"
import { LockPasswordIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AutoHeight } from "@/components/motion/auto-height"
import { Reveal } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { PasswordForm } from "./password-form"
import { PASSWORD_OPEN_EVENT } from "./password-setup-notice"
import { SavedStatus } from "./saved-status"
import { SetPasswordForm } from "./set-password-form"

interface PasswordSettingsProps {
  /** `null` tant que le serveur n'a pas répondu. */
  hasPassword: boolean | null
  onPasswordSet: () => void
}

/**
 * Réglage « Mot de passe » : résumé replié quand il existe déjà, formulaire
 * pour le changer, ou création pour un compte qui n'en a pas encore.
 */
export function PasswordSettings({ hasPassword, onPasswordSet }: PasswordSettingsProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [justSaved, setJustSaved] = useState(false)

  useEffect(() => {
    if (!justSaved) return
    const timeout = setTimeout(() => setJustSaved(false), 2800)
    return () => clearTimeout(timeout)
  }, [justSaved])

  useEffect(() => {
    function open() {
      setIsEditing(true)
    }
    window.addEventListener(PASSWORD_OPEN_EVENT, open)
    return () => window.removeEventListener(PASSWORD_OPEN_EVENT, open)
  }, [])

  if (hasPassword === null) {
    return (
      <div role="status" className="flex h-16 items-center justify-center rounded-3xl border bg-card text-muted-foreground">
        <Spinner size={18} />
        <span className="sr-only">Chargement…</span>
      </div>
    )
  }

  if (!hasPassword) return <SetPasswordForm onDone={onPasswordSet} />

  return (
    <AutoHeight>
      <div className="rounded-3xl border bg-card">
        <div className="flex items-center gap-3 p-3 sm:gap-3.5 sm:p-3.5">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full bg-voice/10 text-voice sm:size-10"
          >
            <HugeiconsIcon icon={LockPasswordIcon} size={18} strokeWidth={1.8} />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-medium">Mot de passe défini</p>
              <SavedStatus show={justSaved && !isEditing}>Modifié</SavedStatus>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {isEditing ? "Saisissez l'actuel, puis le nouveau." : "Nouveaux appareils et actions sensibles."}
            </p>
          </div>

          {!isEditing && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Modifier le mot de passe"
              onClick={() => {
                setJustSaved(false)
                setIsEditing(true)
              }}
              className="h-9 shrink-0 rounded-full px-2.5 sm:gap-1.5 sm:px-3"
            >
              <HugeiconsIcon icon={PencilEdit02Icon} size={14} strokeWidth={2} aria-hidden />
              <span className="hidden sm:inline">Modifier</span>
            </Button>
          )}
        </div>

        <Reveal show={isEditing} gap={0}>
          <div className="border-t px-3 pt-4 pb-3 sm:px-4 sm:pb-4">
            <PasswordForm
              onCancel={() => setIsEditing(false)}
              onSaved={() => {
                setIsEditing(false)
                setJustSaved(true)
              }}
            />
          </div>
        </Reveal>
      </div>
    </AutoHeight>
  )
}
