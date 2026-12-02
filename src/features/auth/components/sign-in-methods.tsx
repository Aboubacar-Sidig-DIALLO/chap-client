"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Swap } from "@/components/motion/swap"
import { Spinner } from "@/components/ui/spinner"
import { useKnownDevice } from "../hooks/use-known-device"
import { SignInForm } from "./sign-in-form"

interface SignInMethodsProps {
  initialEmail: string
  next: string | null
}

/**
 * Connexion par email : on demande d'abord au serveur si cet appareil est
 * de confiance, puis on affiche le formulaire adapté (email seul, ou
 * email + mot de passe). Sur un appareil de confiance, « Ce n'est pas mon
 * appareil ? » le fait oublier, sans avoir à se connecter. Les autres
 * méthodes (clé d'accès, QR) restent dans `SignInAlternatives`, sous le formulaire.
 */
export function SignInMethods({ initialEmail, next }: SignInMethodsProps) {
  const { status, forget, isForgetting } = useKnownDevice()
  const [isConfirming, setIsConfirming] = useState(false)

  return (
    <Swap swapKey={status}>
      {status === "checking" ? (
        <div role="status" className="flex h-32 items-center justify-center text-muted-foreground">
          <Spinner size={20} />
          <span className="sr-only">Vérification de l&apos;appareil…</span>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* `key` : le formulaire repart de zéro quand l'appareil est oublié. */}
          <SignInForm key={status} initialEmail={initialEmail} next={next} isDeviceKnown={status === "known"} />

          {status === "known" && (
            <button
              type="button"
              onClick={() => setIsConfirming(true)}
              disabled={isForgetting}
              className="mx-auto rounded-full px-3 py-1.5 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
            >
              {isForgetting ? "Oubli de l'appareil…" : "Ce n'est pas votre appareil ?"}
            </button>
          )}

          <ConfirmDialog
            open={isConfirming}
            onOpenChange={setIsConfirming}
            title="Oublier cet appareil ?"
            description="Il ne sera plus de confiance pour aucun compte : le mot de passe y sera demandé à chaque connexion. Idéal sur un appareil partagé ou public."
            confirmLabel="Oublier cet appareil"
            onConfirm={() => void forget()}
          />
        </div>
      )}
    </Swap>
  )
}
