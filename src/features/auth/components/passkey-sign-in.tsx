"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { FingerPrintIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Reveal } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { authClient } from "@/lib/auth-client"
import { type AuthError, getAuthErrorMessage } from "../lib/errors"
import { isPasskeyCancellation, isPasskeySupported } from "../lib/passkeys"

/**
 * Refus du serveur qui méritent d'être dits même quand la clé a été proposée
 * par le champ email (le reste n'est qu'une fenêtre fermée, ou remplacée par
 * le bouton).
 */
const MEANINGFUL_CODES = new Set(["PASSKEY_NOT_FOUND", "PASSKEY_NOT_ALLOWED", "BANNED_USER", "AUTHENTICATION_FAILED"])

/**
 * Le libellé du bouton selon l'écran :
 * - mobile : le geste que chacun connaît (le téléphone a son capteur) ;
 * - grand écran : le nom de la méthode, car on s'y sert aussi d'un code
 *   (Windows Hello) ou d'une clé enregistrée sur son téléphone.
 */
const LABELS = {
  mobile: "Se connecter par empreinte ou visage",
  desktop: "Se connecter avec une clé d'accès",
} as const

/** Prise en charge des clés d'accès, connue seulement côté navigateur. */
function usePasskeySupport() {
  return useSyncExternalStore(
    () => () => {},
    isPasskeySupported,
    () => false
  )
}

/**
 * En tête de la connexion : se connecter avec une clé d'accès, dite par le
 * geste sur mobile (voir `LABELS`). Un appui,
 * l'empreinte ou le visage, et c'est fait — sans email à taper. Le champ
 * email propose aussi les clés de l'appareil, dans ses suggestions
 * (remplissage automatique, là où le navigateur le permet).
 * Rien n'est affiché si le navigateur ne connaît pas les clés d'accès.
 */
export function PasskeySignIn() {
  const isSupported = usePasskeySupport()
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)

  // Les clés de l'appareil, proposées dans les suggestions du champ email.
  useEffect(() => {
    if (!isSupported) return
    let isCancelled = false
    async function offerInAutofill() {
      const canAutofill = await PublicKeyCredential.isConditionalMediationAvailable?.().catch(() => false)
      if (!canAutofill || isCancelled) return
      const { error: autofillError } = await authClient.signIn.passkey({ autoFill: true })
      const code = (autofillError as AuthError | null)?.code
      if (!isCancelled && code && MEANINGFUL_CODES.has(code)) setError({ code })
    }
    void offerInAutofill()
    return () => {
      isCancelled = true
    }
  }, [isSupported])

  async function signIn() {
    setIsPending(true)
    setError(null)
    const { error: signInError } = await authClient.signIn.passkey()
    // Succès : le bouton reste en attente jusqu'à la redirection.
    if (!signInError) return
    if (!isPasskeyCancellation(signInError)) setError(signInError)
    setIsPending(false)
  }

  if (!isSupported) return null

  return (
    <div className="flex w-full flex-col gap-4">
      <Button
        type="button"
        size="lg"
        variant="outline"
        disabled={isPending}
        onClick={() => void signIn()}
        title="Empreinte, visage ou code de votre appareil : ni email ni mot de passe"
        className="h-12 w-full gap-2.5 rounded-full text-base sm:h-11"
      >
        {isPending ? (
          <Spinner />
        ) : (
          <HugeiconsIcon icon={FingerPrintIcon} size={20} strokeWidth={1.8} aria-hidden className="text-voice" />
        )}
        {/* Un seul libellé visible (et lu) à la fois, au même seuil que le QR code de l'ordinateur. */}
        <span className="md:hidden">{LABELS.mobile}</span>
        <span className="hidden md:inline">{LABELS.desktop}</span>
      </Button>

      <Reveal show={error !== null} gap={0}>
        <p role="alert" className="text-sm text-destructive">
          {error && getAuthErrorMessage(error)}
        </p>
      </Reveal>

      <div aria-hidden className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        ou par email
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  )
}
