"use client"

import {
  Alert02Icon,
  ArrowReloadHorizontalIcon,
  CancelCircleIcon,
  ComputerCheckIcon,
  SmartPhone01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useMediaQuery } from "@/features/chat/hooks/use-media-query"
import { QrCode } from "@/features/invites/components/qr-code"
import { APP_NAME } from "@/lib/config"
import { cn } from "@/lib/utils"
import { useQrLogin, type QrLoginView } from "../hooks/use-qr-login"
import { ROUTES } from "../lib/routes"

/** Ce qui recouvre le QR code, selon l'état de la demande. */
interface Veil {
  icon: IconSvgElement
  title: string
  description: string
  /** Tourne pendant l'attente (confirmation, ouverture de session). */
  isBusy?: boolean
  action?: { label: string; icon?: IconSvgElement }
}

function veilOf(view: QrLoginView): Veil | null {
  switch (view.phase) {
    case "scanned":
      return {
        icon: SmartPhone01Icon,
        title: "Confirmez sur votre téléphone",
        description: "Touchez « Oui, c'est moi » pour ouvrir la session ici.",
        isBusy: true,
        action: { label: "Annuler" },
      }
    case "signing-in":
      return { icon: ComputerCheckIcon, title: "C'est vous !", description: "Ouverture de la session…", isBusy: true }
    case "denied":
      return {
        icon: CancelCircleIcon,
        title: "Connexion refusée",
        description: "Elle a été refusée sur le téléphone.",
        action: { label: "Nouveau code", icon: ArrowReloadHorizontalIcon },
      }
    case "error":
      return { icon: Alert02Icon, title: "Code indisponible", description: view.message, action: { label: "Réessayer", icon: ArrowReloadHorizontalIcon } }
    default:
      return null
  }
}

/**
 * Sur grand écran, dans la fenêtre « QR code » : se connecter en scannant un QR
 * code avec l'application déjà connectée sur son téléphone. Le code se
 * renouvelle tout seul ; scanné, un voile invite à confirmer sur le téléphone.
 * Sur mobile, rien n'est demandé au serveur (on y est déjà, sur le téléphone).
 */
export function QrLoginPanel({ className }: { className?: string }) {
  const isLargeScreen = useMediaQuery("(min-width: 768px)")
  const { view, restart } = useQrLogin({ enabled: isLargeScreen })
  const veil = veilOf(view)
  const code = view.phase === "ready" ? view.code : null

  return (
    <section
      aria-labelledby="qr-login-title"
      className={cn("flex flex-col items-center gap-5 rounded-[2rem] border bg-card p-6 text-center", className)}
    >
      <div className="space-y-1">
        <h2 id="qr-login-title" className="text-lg font-semibold tracking-tight">
          Avec votre téléphone
        </h2>
        <p className="text-sm text-balance text-muted-foreground">Sans email ni code : scannez, confirmez, c&apos;est fait.</p>
      </div>

      {/* Toujours clair, même en thème sombre : c'est ce que les appareils photo lisent le mieux. */}
      <div className="relative w-full max-w-56 overflow-hidden rounded-[2rem] bg-white p-3 shadow-sm ring-1 ring-black/5">
        <Swap swapKey={code ?? view.phase} className="aspect-square">
          {code ? (
            <QrCode
              value={`${window.location.origin}${ROUTES.deviceLogin(code)}`}
              label={`QR code de connexion : à scanner avec ${APP_NAME} sur votre téléphone`}
              className="size-full"
            />
          ) : (
            <QrPlaceholder isBlurred={veil !== null} />
          )}
        </Swap>

        {veil && <QrVeil veil={veil} onAction={restart} />}
      </div>

      <ol className="flex w-full max-w-64 flex-col gap-2.5 text-left text-sm">
        <Step index={1}>
          Ouvrez <strong className="font-medium">{APP_NAME}</strong> sur votre téléphone, connecté à votre compte
        </Step>
        <Step index={2}>Scannez ce code avec l&apos;appareil photo</Step>
        <Step index={3}>Confirmez : « Oui, c&apos;est moi »</Step>
      </ol>
    </section>
  )
}

/** L'emplacement du code, le temps qu'il arrive (ou flouté sous un voile). */
function QrPlaceholder({ isBlurred }: { isBlurred: boolean }) {
  return (
    <div
      className={cn(
        "grid size-full place-items-center rounded-2xl bg-neutral-100 transition-[filter,opacity] duration-300",
        isBlurred && "opacity-40 blur-[2px]"
      )}
    >
      {!isBlurred && <Spinner size={22} className="text-neutral-400" />}
    </div>
  )
}

function QrVeil({ veil, onAction }: { veil: Veil; onAction: () => void }) {
  return (
    <div
      role="status"
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/85 p-4 text-neutral-900 backdrop-blur-sm"
    >
      <span className="relative grid size-11 place-items-center rounded-full bg-voice/10 text-voice">
        <HugeiconsIcon icon={veil.icon} size={22} strokeWidth={2} aria-hidden />
        {veil.isBusy && (
          <span aria-hidden className="absolute inset-0 rounded-full ring-2 ring-voice/30 motion-safe:animate-ping" />
        )}
      </span>
      <div className="space-y-0.5">
        <p className="text-sm font-semibold">{veil.title}</p>
        <p className="text-xs text-balance text-neutral-600">{veil.description}</p>
      </div>
      {veil.action && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onAction}
          className="mt-1 h-8 rounded-full border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100"
        >
          {veil.action.icon && <HugeiconsIcon icon={veil.action.icon} strokeWidth={2} data-icon="inline-start" />}
          {veil.action.label}
        </Button>
      )}
    </div>
  )
}

function Step({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span
        aria-hidden
        className="grid size-5 shrink-0 place-items-center rounded-full bg-voice/10 text-[11px] font-semibold text-voice tabular-nums"
      >
        {index}
      </span>
      <span className="text-muted-foreground">{children}</span>
    </li>
  )
}
