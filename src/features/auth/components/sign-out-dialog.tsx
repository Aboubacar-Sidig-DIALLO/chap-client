"use client"

import { useEffect, useId, useState } from "react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Reveal } from "@/components/motion/reveal"
import { Switch } from "@/components/ui/switch"
import { authClient } from "@/lib/auth-client"
import { signOut } from "../lib/sign-out"

type SignOutDialogProps =
  | { trigger: React.ReactNode; triggerLabel: string; open?: never; onOpenChange?: never }
  | { trigger?: never; triggerLabel?: never; open: boolean; onOpenChange: (open: boolean) => void }

/**
 * Déconnexion, après confirmation. Si cet appareil est de confiance pour le
 * compte, on choisit de le garder ou non — désactivé par défaut : sans geste
 * de l'utilisateur, il est oublié, et le mot de passe y sera demandé.
 */
export function SignOutDialog(props: SignOutDialogProps) {
  const [keepDevice, setKeepDevice] = useState(false)

  return (
    <ConfirmDialog
      {...props}
      title="Se déconnecter ?"
      description="Vos conversations restent sur votre compte : vous les retrouverez en vous reconnectant."
      confirmLabel="Se déconnecter"
      onConfirm={() => void signOut({ keepDevice })}
    >
      {/* Monté à l'ouverture seulement : la confiance est relue à chaque fois. */}
      <KeepDeviceChoice checked={keepDevice} onCheckedChange={setKeepDevice} />
    </ConfirmDialog>
  )
}

/** Cet appareil est-il de confiance pour le compte ? `null` tant que le serveur n'a pas répondu. */
function useIsTrustedDevice() {
  const [isTrusted, setIsTrusted] = useState<boolean | null>(null)

  useEffect(() => {
    let isCancelled = false
    void authClient.getKnownDeviceStatus().then(({ data }) => {
      if (!isCancelled) setIsTrusted(data?.isTrusted ?? false)
    })
    return () => {
      isCancelled = true
    }
  }, [])

  return isTrusted
}

function KeepDeviceChoice({
  checked,
  onCheckedChange,
}: {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  const isTrusted = useIsTrustedDevice()
  const switchId = useId()
  const hintId = useId()

  return (
    // Pas de place réservée : la plupart des appareils ne sont pas de confiance.
    <Reveal show={isTrusted === true} gapSide="after" gap={0}>
      <div className="flex items-start gap-3 rounded-2xl bg-muted/60 p-3.5 text-left">
        <label htmlFor={switchId} className="min-w-0 flex-1 cursor-pointer space-y-0.5">
          <span className="block text-sm font-medium">Garder comme appareil de confiance</span>
          <span id={hintId} className="block text-xs text-pretty text-muted-foreground">
            {checked
              ? "Votre adresse suffira pour revenir sur cet appareil."
              : "Désactivé : il sera oublié, et votre mot de passe y sera demandé."}
          </span>
        </label>
        <Switch
          id={switchId}
          checked={checked}
          onCheckedChange={onCheckedChange}
          aria-describedby={hintId}
          className="mt-0.5"
        />
      </div>
    </Reveal>
  )
}
