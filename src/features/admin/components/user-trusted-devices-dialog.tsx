"use client"

import { useEffect, useState } from "react"
import { ComputerIcon, Delete02Icon, SmartPhone01Icon, Tablet01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { AnimatedItem, AnimatedItems } from "@/components/motion/animated-list"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import type { TrustedDevice } from "@/features/auth/lib/known-device-client"
import { AdminActionError, adminApi } from "../lib/api"
import { formatDate, formatDateTime } from "../lib/format"
import type { AdminUser } from "../types"
import { AdminSheet, FormError } from "./admin-sheet"

const ICONS: Record<TrustedDevice["kind"], IconSvgElement> = {
  phone: SmartPhone01Icon,
  tablet: Tablet01Icon,
  computer: ComputerIcon,
}

interface UserTrustedDevicesDialogProps {
  user: AdminUser
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Un ou plusieurs appareils ont été oubliés. */
  onForgotten: (message: string) => void
}

/**
 * Appareils de confiance d'un compte : ceux où son adresse seule suffit pour
 * se connecter. Les oublier (un à un, ou tous après une compromission) y fait
 * de nouveau demander le mot de passe ; ses sessions ouvertes ne changent pas.
 */
export function UserTrustedDevicesDialog({ user, open, onOpenChange, onForgotten }: UserTrustedDevicesDialogProps) {
  return (
    <AdminSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Appareils de confiance de ${user.name}`}
      description="Sur ces appareils, son adresse seule suffit pour se connecter. Oublier un appareil y fait de nouveau demander le mot de passe."
    >
      <TrustedDeviceList user={user} onForgotten={onForgotten} />
    </AdminSheet>
  )
}

function TrustedDeviceList({ user, onForgotten }: Pick<UserTrustedDevicesDialogProps, "user" | "onForgotten">) {
  const [devices, setDevices] = useState<TrustedDevice[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [isConfirmingAll, setIsConfirmingAll] = useState(false)

  useEffect(() => {
    let isCurrent = true
    adminApi
      .listTrustedDevices(user.id)
      .then((result) => {
        if (isCurrent) setDevices(result)
      })
      .catch((loadError: unknown) => {
        if (isCurrent) setError(messageOf(loadError))
      })
    return () => {
      isCurrent = false
    }
  }, [user.id])

  async function forget(device: TrustedDevice) {
    setPendingId(device.id)
    setError(null)
    try {
      await adminApi.forgetTrustedDevice(user.id, device.id)
      setDevices((current) => current?.filter((item) => item.id !== device.id) ?? null)
      onForgotten(`« ${device.label} » n'est plus de confiance`)
    } catch (forgetError) {
      setError(messageOf(forgetError))
    }
    setPendingId(null)
  }

  async function forgetAll() {
    setError(null)
    try {
      await adminApi.forgetAllTrustedDevices(user.id)
      setDevices([])
      onForgotten(`Plus aucun appareil de confiance pour ${user.name}`)
    } catch (forgetError) {
      setError(messageOf(forgetError))
    }
  }

  if (!devices) {
    return error ? (
      <FormError message={error} />
    ) : (
      <p role="status" className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
        <Spinner size={16} /> Chargement des appareils…
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {devices.length === 0 ? (
        <p className="rounded-2xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
          Aucun appareil de confiance : {user.name} saisit son mot de passe à chaque connexion.
        </p>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-2xl border">
          <AnimatedItems>
            {devices.map((device) => (
              <AnimatedItem key={device.id} className="flex items-center gap-3 border-t px-3 py-2.5 first:border-t-0">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                  <HugeiconsIcon icon={ICONS[device.kind]} size={18} strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {device.label}
                    {device.location && <span className="font-normal text-muted-foreground"> · {device.location}</span>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    Utilisé le {formatDateTime(device.lastUsedAt)} · jusqu&apos;au {formatDate(device.expiresAt)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Oublier ${device.label}`}
                  disabled={pendingId !== null}
                  onClick={() => void forget(device)}
                  className="size-9 text-muted-foreground hover:text-destructive"
                >
                  {pendingId === device.id ? (
                    <Spinner size={14} />
                  ) : (
                    <HugeiconsIcon icon={Delete02Icon} size={18} strokeWidth={2} />
                  )}
                </Button>
              </AnimatedItem>
            ))}
          </AnimatedItems>
        </ul>
      )}

      <FormError message={error} />

      {devices.length > 1 && (
        <>
          <Button
            variant="outline"
            size="lg"
            onClick={() => setIsConfirmingAll(true)}
            className="h-11 text-destructive hover:text-destructive"
          >
            Oublier les {devices.length} appareils
          </Button>
          <ConfirmDialog
            open={isConfirmingAll}
            onOpenChange={setIsConfirmingAll}
            title={`Oublier tous les appareils de ${user.name} ?`}
            description="Son mot de passe sera demandé partout à la prochaine connexion. Ses sessions ouvertes ne sont pas fermées : utilisez « Voir les sessions » pour cela."
            confirmLabel="Tout oublier"
            onConfirm={() => void forgetAll()}
          />
        </>
      )}
    </div>
  )
}

function messageOf(error: unknown) {
  return error instanceof AdminActionError ? error.message : "Impossible de joindre le serveur."
}
