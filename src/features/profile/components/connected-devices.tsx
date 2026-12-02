"use client"

import { useState } from "react"
import {
  ComputerIcon,
  Logout01Icon,
  SecurityCheckIcon,
  SmartPhone01Icon,
  Tablet01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { AnimatedItem, AnimatedItems } from "@/components/motion/animated-list"
import { AutoHeight } from "@/components/motion/auto-height"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import type { ConnectedDevice } from "@/features/auth/lib/devices-client"
import { getAuthErrorMessage } from "@/features/auth/lib/errors"
import { useNow } from "@/features/social/hooks/use-now"
import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"
import { useConnectedDevices } from "../hooks/use-connected-devices"
import { describeActivity } from "../lib/devices"

const ICONS: Record<ConnectedDevice["kind"], IconSvgElement> = {
  phone: SmartPhone01Icon,
  tablet: Tablet01Icon,
  computer: ComputerIcon,
}

/** Ce que l'on s'apprête à déconnecter, le temps de confirmer. */
type PendingRevoke = { type: "one"; device: ConnectedDevice } | { type: "others"; count: number }

/**
 * « Mes appareils connectés », sur la page de profil : chaque appareil où le
 * compte est ouvert (« iPhone · Paris · il y a 2 min »), cet appareil en
 * tête, et « Déconnecter » pour chacun des autres — ou pour tous d'un coup,
 * après un téléphone perdu. Un appareil déconnecté doit se reconnecter, et
 * ne reçoit plus ni messages ni notifications.
 */
export function ConnectedDevices() {
  const { devices, error, revoke, revokeOthers } = useConnectedDevices()
  const { data: session } = authClient.useSession()
  const [pending, setPending] = useState<PendingRevoke | null>(null)
  const now = useNow()

  // Session « en tant que » d'un administrateur : on regarde, on ne déconnecte pas.
  const canRevoke = !session?.session.impersonatedBy
  const others = devices?.filter((device) => !device.isCurrent) ?? []

  function confirm() {
    if (!pending) return
    void (pending.type === "one" ? revoke(pending.device.id) : revokeOthers())
  }

  return (
    <div className="flex flex-col gap-2">
      <AutoHeight>
        <ul aria-busy={devices === null} className="divide-y overflow-hidden rounded-3xl border bg-card">
          {devices === null ? (
            <DeviceSkeleton />
          ) : (
            <AnimatedItems>
              {devices.map((device) => (
                <AnimatedItem key={device.id}>
                  <DeviceRow
                    device={device}
                    activity={describeActivity(device, now)}
                    // Cet appareil se déconnecte par « Se déconnecter », plus bas : pas de bouton ici.
                    onRevoke={canRevoke && !device.isCurrent ? () => setPending({ type: "one", device }) : undefined}
                  />
                </AnimatedItem>
              ))}
            </AnimatedItems>
          )}
        </ul>
      </AutoHeight>

      {error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {getAuthErrorMessage(error)}
        </p>
      )}

      {canRevoke && others.length > 1 && (
        <Button
          variant="outline"
          onClick={() => setPending({ type: "others", count: others.length })}
          className="h-11 rounded-full text-destructive hover:text-destructive"
        >
          <HugeiconsIcon icon={Logout01Icon} strokeWidth={2} data-icon="inline-start" />
          Déconnecter les {others.length} autres appareils
        </Button>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        title={
          pending?.type === "one" ? `Déconnecter « ${pending.device.label} » ?` : "Déconnecter les autres appareils ?"
        }
        description={
          pending?.type === "one"
            ? pending.device.isTrusted
              ? "Ses messages et ses notifications s'arrêtent aussitôt. Il cesse aussi d'être de confiance : pour revenir, il faudra votre mot de passe."
              : "Ses messages et ses notifications s'arrêtent aussitôt. Pour revenir, il faudra se reconnecter."
            : `Les ${pending?.count ?? 0} autres appareils sont déconnectés et ne sont plus de confiance : pour revenir, il leur faudra votre mot de passe. Celui-ci reste connecté.`
        }
        confirmLabel="Déconnecter"
        onConfirm={confirm}
      />
    </div>
  )
}

interface DeviceRowProps {
  device: ConnectedDevice
  /** « Paris · il y a 2 min » */
  activity: string
  /** Absent pour cet appareil (« Se déconnecter », plus bas) ou en session « en tant que ». */
  onRevoke?: () => void
}

function DeviceRow({ device, activity, onRevoke }: DeviceRowProps) {
  return (
    <div className="flex items-center gap-2.5 py-3 pr-2 pl-3 sm:gap-3 sm:pl-4">
      <span
        aria-hidden
        className={cn(
          "relative grid size-9 shrink-0 place-items-center rounded-full sm:size-10",
          device.isCurrent ? "bg-voice/12 text-voice" : "bg-muted text-muted-foreground"
        )}
      >
        <HugeiconsIcon icon={ICONS[device.kind]} size={18} strokeWidth={1.8} />
        {(device.isOnline || device.isCurrent) && (
          <span className="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-card sm:size-3" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium">
          <span className="truncate">{device.label}</span>
          {device.isCurrent && (
            <span className="shrink-0 rounded-full bg-voice/10 px-2 py-0.5 text-[11px] font-medium text-voice">
              Cet appareil
            </span>
          )}
          {device.isTrusted && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <HugeiconsIcon icon={SecurityCheckIcon} size={12} strokeWidth={2} aria-hidden />
              <span className="sm:hidden">Confiance</span>
              <span className="hidden sm:inline">De confiance</span>
            </span>
          )}
        </p>
        <p className="truncate text-xs text-muted-foreground first-letter:uppercase">{activity}</p>
      </div>

      {onRevoke && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onRevoke}
          aria-label={`Déconnecter ${device.label}`}
          className="h-8 shrink-0 gap-1.5 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive sm:px-3"
        >
          <HugeiconsIcon icon={Logout01Icon} size={16} strokeWidth={2} aria-hidden className="sm:hidden" />
          <span className="hidden sm:inline">Déconnecter</span>
        </Button>
      )}
    </div>
  )
}

/** La forme de la liste, le temps qu'elle arrive. */
function DeviceSkeleton() {
  return (
    <>
      {[0, 1].map((index) => (
        <li key={index} className="flex items-center gap-3 px-4 py-3">
          <span className="size-10 shrink-0 animate-pulse rounded-full bg-muted" />
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="h-3.5 w-28 animate-pulse rounded-full bg-muted" />
            <span className="h-3 w-40 animate-pulse rounded-full bg-muted" />
          </span>
        </li>
      ))}
    </>
  )
}
