"use client"

import { useState } from "react"
import { ComputerIcon, SecurityCheckIcon, SmartPhone01Icon, Tablet01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { AnimatedItem, AnimatedItems } from "@/components/motion/animated-list"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { getAuthErrorMessage } from "@/features/auth/lib/errors"
import type { TrustedDevice } from "@/features/auth/lib/known-device-client"
import { useNow } from "@/features/social/hooks/use-now"
import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"
import { useTrustedDevices } from "../hooks/use-trusted-devices"
import { describeTrust } from "../lib/devices"

/**
 * Ancre de la section, ouverte depuis l'email d'alerte de connexion — à
 * garder synchronisée avec le serveur (`sse/src/auth/known-devices/sign-in-alert.ts`).
 */
export const TRUSTED_DEVICES_ANCHOR = "appareils-de-confiance"

const ICONS: Record<TrustedDevice["kind"], IconSvgElement> = {
  phone: SmartPhone01Icon,
  tablet: Tablet01Icon,
  computer: ComputerIcon,
}

/**
 * « Appareils de confiance », sur la page de profil : les navigateurs où
 * l'adresse seule suffit pour se connecter (« Chrome · Windows · utilisé hier
 * · jusqu'au 2 mars »), celui-ci en tête, et « Oublier » pour chacun : le mot
 * de passe y sera de nouveau demandé.
 */
export function TrustedDevices() {
  const { devices, error, forget } = useTrustedDevices()
  const { data: session } = authClient.useSession()
  const [pending, setPending] = useState<TrustedDevice | null>(null)
  const now = useNow()

  // Session « en tant que » d'un administrateur : on regarde, on ne touche pas.
  const canForget = !session?.session.impersonatedBy
  const listKey = devices === null ? "loading" : devices.length === 0 ? "empty" : "list"

  return (
    <div className="flex flex-col gap-2">
      <AutoHeight>
        <Swap swapKey={listKey}>
          {devices === null ? (
            <ul aria-busy className="divide-y overflow-hidden rounded-3xl border bg-card">
              <TrustedDeviceSkeleton />
            </ul>
          ) : devices.length === 0 ? (
            <EmptyState />
          ) : (
            <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
              <AnimatedItems>
                {devices.map((device) => (
                  <AnimatedItem key={device.id}>
                    <TrustedDeviceRow
                      device={device}
                      details={describeTrust(device, now)}
                      onForget={canForget ? () => setPending(device) : undefined}
                    />
                  </AnimatedItem>
                ))}
              </AnimatedItems>
            </ul>
          )}
        </Swap>
      </AutoHeight>

      {error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {getAuthErrorMessage(error)}
        </p>
      )}

      <p className="px-1 text-sm text-pretty text-muted-foreground">
        Sur ces appareils, votre adresse suffit pour vous connecter, 90 jours au plus. Vous ne reconnaissez pas l&apos;un
        d&apos;eux ? Oubliez-le, et changez votre mot de passe.
      </p>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        title={pending?.isCurrent ? "Oublier cet appareil ?" : `Oublier « ${pending?.label ?? ""} » ?`}
        description={
          pending?.isCurrent
            ? "Vous restez connecté. À votre prochaine connexion ici, votre mot de passe sera demandé."
            : "Votre mot de passe y sera demandé à la prochaine connexion. S'il est connecté en ce moment, déconnectez-le aussi dans « Appareils connectés »."
        }
        confirmLabel="Oublier"
        onConfirm={() => {
          if (pending) void forget(pending.id)
        }}
      />
    </div>
  )
}

interface TrustedDeviceRowProps {
  device: TrustedDevice
  /** « Paris · utilisé hier · jusqu'au 2 mars » */
  details: string
  /** Absent en session « en tant que ». */
  onForget?: () => void
}

function TrustedDeviceRow({ device, details, onForget }: TrustedDeviceRowProps) {
  return (
    <div className="flex items-center gap-3 py-3 pr-2 pl-4">
      <span
        aria-hidden
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full",
          device.isCurrent ? "bg-voice/12 text-voice" : "bg-muted text-muted-foreground"
        )}
      >
        <HugeiconsIcon icon={ICONS[device.kind]} size={20} strokeWidth={1.8} />
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium">
          <span className="truncate">{device.label}</span>
          {device.isCurrent && (
            <span className="shrink-0 rounded-full bg-voice/10 px-2 py-0.5 text-[11px] font-medium text-voice">
              Cet appareil
            </span>
          )}
        </p>
        <p className="truncate text-xs text-muted-foreground first-letter:uppercase">{details}</p>
      </div>

      {onForget && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onForget}
          aria-label={`Oublier ${device.label}`}
          className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          Oublier
        </Button>
      )}
    </div>
  )
}

/** Aucun appareil de confiance : comment en ajouter un, sans y pousser. */
function EmptyState() {
  return (
    <div className="flex items-start gap-3 rounded-3xl border border-dashed bg-card px-4 py-4">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
        <HugeiconsIcon icon={SecurityCheckIcon} size={20} strokeWidth={1.8} />
      </span>
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-medium">Aucun appareil de confiance</p>
        <p className="text-xs text-pretty text-muted-foreground">
          Votre mot de passe est demandé partout. Pour ne plus le saisir sur un appareil personnel, activez « Se
          souvenir de cet appareil » en vous connectant.
        </p>
      </div>
    </div>
  )
}

/** La forme de la liste, le temps qu'elle arrive. */
function TrustedDeviceSkeleton() {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="size-10 shrink-0 animate-pulse rounded-full bg-muted" />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="h-3.5 w-28 animate-pulse rounded-full bg-muted" />
        <span className="h-3 w-44 animate-pulse rounded-full bg-muted" />
      </span>
    </li>
  )
}
