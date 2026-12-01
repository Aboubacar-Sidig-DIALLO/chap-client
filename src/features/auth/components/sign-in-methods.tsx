"use client"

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
 * email + mot de passe). Les autres méthodes (clé d'accès, QR) restent
 * dans `SignInAlternatives`, sous le formulaire.
 */
export function SignInMethods({ initialEmail, next }: SignInMethodsProps) {
  const { status } = useKnownDevice()

  return (
    <Swap swapKey={status === "checking" ? "checking" : "ready"}>
      {status === "checking" ? (
        <div role="status" className="flex h-32 items-center justify-center text-muted-foreground">
          <Spinner size={20} />
          <span className="sr-only">Vérification de l&apos;appareil…</span>
        </div>
      ) : (
        <SignInForm initialEmail={initialEmail} next={next} isDeviceKnown={status === "known"} />
      )}
    </Swap>
  )
}
