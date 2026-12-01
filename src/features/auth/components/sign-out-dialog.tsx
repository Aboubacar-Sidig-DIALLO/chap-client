"use client"

import { useId, useState } from "react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Switch } from "@/components/ui/switch"
import { signOut } from "../lib/sign-out"

type SignOutDialogProps =
  | { trigger: React.ReactNode; triggerLabel: string; open?: never; onOpenChange?: never }
  | { trigger?: never; triggerLabel?: never; open: boolean; onOpenChange: (open: boolean) => void }

/**
 * Déconnexion, après confirmation. Par défaut, l'appareil reste de confiance :
 * l'adresse email suffira pour revenir. Sur un appareil partagé ou public, on
 * le fait oublier : il faudra alors de nouveau le mot de passe.
 */
export function SignOutDialog(props: SignOutDialogProps) {
  const [keepDevice, setKeepDevice] = useState(true)
  const switchId = useId()
  const hintId = useId()

  return (
    <ConfirmDialog
      {...props}
      title="Se déconnecter ?"
      description={
        keepDevice
          ? "Sur cet appareil, votre adresse email suffira pour vous reconnecter."
          : "Pour revenir sur cet appareil, il faudra de nouveau votre mot de passe."
      }
      confirmLabel="Se déconnecter"
      onConfirm={() => void signOut({ keepDevice })}
    >
      <div className="flex items-start gap-3 rounded-2xl bg-muted/60 p-3.5 text-left">
        <label htmlFor={switchId} className="min-w-0 flex-1 cursor-pointer space-y-0.5">
          <span className="block text-sm font-medium">Garder comme appareil de confiance</span>
          <span id={hintId} className="block text-xs text-muted-foreground">
            À désactiver sur un appareil partagé ou public.
          </span>
        </label>
        <Switch
          id={switchId}
          checked={keepDevice}
          onCheckedChange={setKeepDevice}
          aria-describedby={hintId}
          className="mt-0.5"
        />
      </div>
    </ConfirmDialog>
  )
}
