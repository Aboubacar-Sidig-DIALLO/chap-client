"use client"

import { SecurityLockIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"

/** Ancre de la section « Mot de passe » du profil. */
export const PASSWORD_SETTINGS_ANCHOR = "mot-de-passe"

/** Fait défiler jusqu'à la section « Mot de passe » et place le curseur dans son champ. */
export function goToPasswordSettings() {
  const section = document.getElementById(PASSWORD_SETTINGS_ANCHOR)
  if (!section) return
  section.scrollIntoView({ behavior: "smooth", block: "start" })
  section.querySelector("input")?.focus({ preventScroll: true })
}

interface PasswordSetupNoticeProps {
  /** Ce que le mot de passe permettra : « supprimer votre compte ». */
  action: string
  /** Ferme la fenêtre, puis mène à la section « Mot de passe ». */
  onGoToPassword: () => void
}

/**
 * Compte créé avant les mots de passe : une action sensible se confirme par
 * le mot de passe, il faut donc d'abord en créer un. (L'adresse, visible dans
 * le profil, ne prouverait pas que l'on est le titulaire.)
 */
export function PasswordSetupNotice({ action, onGoToPassword }: PasswordSetupNoticeProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-muted/60 p-3.5 text-left">
      <p className="flex gap-2.5 text-sm text-pretty text-muted-foreground">
        <HugeiconsIcon icon={SecurityLockIcon} size={18} strokeWidth={2} aria-hidden className="mt-px shrink-0 text-voice" />
        <span>
          Pour {action}, confirmez avec votre mot de passe. Votre compte n&apos;en a pas encore : créez-le d&apos;abord.
        </span>
      </p>
      <Button type="button" variant="outline" onClick={onGoToPassword} className="h-10 self-start rounded-full">
        Créer mon mot de passe
      </Button>
    </div>
  )
}
