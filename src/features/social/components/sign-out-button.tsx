"use client"

import { Logout01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { SignOutDialog } from "@/features/auth/components/sign-out-dialog"

/** Déconnexion, après confirmation (un clic malheureux ne ferme pas la session). */
export function SignOutButton() {
  return (
    <SignOutDialog
      trigger={<HugeiconsIcon icon={Logout01Icon} size={18} strokeWidth={2} />}
      triggerLabel="Se déconnecter"
    />
  )
}
