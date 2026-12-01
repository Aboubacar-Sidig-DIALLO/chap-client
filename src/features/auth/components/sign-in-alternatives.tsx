"use client"

import { useState } from "react"
import { Cancel01Icon, FingerPrintIcon, QrCodeIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { SHEET_BACKDROP_CLASS, SHEET_POPUP_CLASS } from "@/components/confirm-dialog"
import { Reveal } from "@/components/motion/reveal"
import { buttonVariants } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import type { PasskeySignInState } from "../hooks/use-passkey-sign-in"
import { getAuthErrorMessage } from "../lib/errors"
import { QrLoginPanel } from "./qr-login-panel"

/**
 * Sous le formulaire, sur tous les écrans : les autres façons d'entrer,
 * réduites à des boutons. Un seul parcours, partout : l'email d'abord.
 *
 * - La clé d'accès se lance d'un clic. Son libellé suit l'écran : sur
 *   téléphone, le geste que chacun connaît (empreinte, visage) ; sur
 *   ordinateur, le nom de la méthode (on s'y sert aussi d'un code, ou de la
 *   clé de son téléphone).
 * - Le QR code, sur grand écran seulement (sur le téléphone, on y est déjà),
 *   s'ouvre dans une fenêtre et n'est demandé au serveur que tant qu'elle
 *   est ouverte.
 */
export function SignInAlternatives({ passkey }: { passkey: PasskeySignInState }) {
  const [isQrOpen, setIsQrOpen] = useState(false)

  return (
    <div className="flex w-full flex-col gap-4">
      <div aria-hidden className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        ou continuer avec
        <span className="h-px flex-1 bg-border" />
      </div>

      <div className="flex gap-3">
        {/* Toujours proposée : si le navigateur ne peut pas, l'appui explique pourquoi. */}
        <AlternativeButton
          icon={FingerPrintIcon}
          label={
            <>
              {/* Un seul libellé visible (et lu) à la fois. */}
              <span className="md:hidden">Empreinte ou visage</span>
              <span className="hidden md:inline">Clé d&apos;accès</span>
            </>
          }
          hint="Empreinte, visage ou code de votre appareil : ni email ni mot de passe"
          isPending={passkey.isPending}
          onClick={() => void passkey.signIn()}
        />
        <AlternativeButton
          icon={QrCodeIcon}
          label="QR code"
          hint="Scannez un code avec votre téléphone, déjà connecté"
          onClick={() => setIsQrOpen(true)}
          className="hidden md:inline-flex"
        />
      </div>

      {/* Refus de la clé (clé inconnue, compte suspendu…), qui se déplie sur place. */}
      <Reveal show={passkey.error !== null} gap={0}>
        <p role="alert" className="text-sm text-destructive">
          {passkey.error && getAuthErrorMessage(passkey.error)}
        </p>
      </Reveal>

      <QrLoginDialog open={isQrOpen} onOpenChange={setIsQrOpen} />
    </div>
  )
}

interface AlternativeButtonProps {
  icon: IconSvgElement
  label: React.ReactNode
  /** Ce que fait la méthode, au survol. */
  hint: string
  isPending?: boolean
  onClick: () => void
  className?: string
}

function AlternativeButton({ icon, label, hint, isPending = false, onClick, className }: AlternativeButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isPending}
      title={hint}
      className={cn(
        buttonVariants({ variant: "outline", size: "lg" }),
        "h-12 flex-1 gap-2.5 rounded-full text-base font-medium md:h-11 md:text-sm",
        className
      )}
    >
      {isPending ? (
        <Spinner />
      ) : (
        <HugeiconsIcon icon={icon} size={20} strokeWidth={1.8} aria-hidden className="text-voice" />
      )}
      {label}
    </button>
  )
}

/** Le QR code de connexion, dans une fenêtre : monté (et demandé) seulement à l'ouverture. */
function QrLoginDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={SHEET_BACKDROP_CLASS} />
        <Dialog.Popup from="bottom" className={cn(SHEET_POPUP_CLASS, "sm:max-w-sm")}>
          <Dialog.Title className="sr-only">Se connecter avec votre téléphone</Dialog.Title>
          <Dialog.Close
            aria-label="Fermer"
            className={buttonVariants({
              variant: "ghost",
              size: "icon",
              className: "absolute top-3 right-3 size-9 text-muted-foreground",
            })}
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} />
          </Dialog.Close>
          <QrLoginPanel className="rounded-none border-0 bg-transparent p-0" />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
