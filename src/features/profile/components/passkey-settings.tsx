"use client"

import { useState, useSyncExternalStore } from "react"
import { Delete02Icon, FingerPrintAddIcon, FingerPrintIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AutoHeight } from "@/components/motion/auto-height"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { isAdmin } from "@/features/admin/lib/roles"
import type { SessionUser } from "@/features/auth/components/session-gate"
import { type AuthError, getAuthErrorMessage } from "@/features/auth/lib/errors"
import { currentDeviceName, isPasskeyCancellation, isPasskeySupported } from "@/features/auth/lib/passkeys"
import { authClient } from "@/lib/auth-client"
import { SavedStatus } from "./saved-status"

const DATE_FORMAT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" })

interface PasskeyRowData {
  id: string
  name?: string | null
  createdAt: Date | string
  /** Synchronisée par le système (trousseau iCloud, Gestionnaire de mots de passe Google…). */
  backedUp: boolean
}

/**
 * Réglage « Clés d'accès », sur la page de profil : celles du compte (une
 * par appareil ou trousseau), l'ajout d'une nouvelle sur cet appareil, et la
 * suppression (confirmée). Réservé aux comptes ordinaires : un administrateur
 * se connecte avec son mot de passe.
 */
export function PasskeySettings({ user }: { user: SessionUser }) {
  const isSupported = useSyncExternalStore(
    () => () => {},
    isPasskeySupported,
    () => true
  )

  if (isAdmin(user)) {
    return <Notice>Les administrateurs se connectent avec leur mot de passe.</Notice>
  }
  if (!isSupported) {
    return <Notice>Ce navigateur ne prend pas en charge les clés d&apos;accès.</Notice>
  }
  return <PasskeyManager />
}

function PasskeyManager() {
  const { data: passkeys, isPending } = authClient.useListPasskeys()
  const [isAdding, setIsAdding] = useState(false)
  const [justAdded, setJustAdded] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)

  async function add() {
    setIsAdding(true)
    setError(null)
    setJustAdded(false)
    const { error: addError } = await authClient.passkey.addPasskey({ name: currentDeviceName() })
    setIsAdding(false)
    if (!addError) setJustAdded(true)
    else if (!isPasskeyCancellation(addError as AuthError)) setError(addError as AuthError)
  }

  async function remove(id: string) {
    setError(null)
    setJustAdded(false)
    const { error: removeError } = await authClient.passkey.deletePasskey({ id })
    if (removeError) setError(removeError as AuthError)
  }

  return (
    <div className="flex flex-col gap-2">
      <AutoHeight>
        <div className="divide-y overflow-hidden rounded-3xl border bg-card">
          {isPending && !passkeys ? (
            <div className="grid h-16 place-items-center">
              <Spinner size={18} className="text-muted-foreground" />
            </div>
          ) : (
            passkeys?.map((passkey) => (
              <PasskeyRow key={passkey.id} passkey={passkey} onRemove={() => void remove(passkey.id)} />
            ))
          )}

          <Button
            variant="ghost"
            disabled={isAdding}
            onClick={() => void add()}
            className="h-14 w-full justify-start gap-3 rounded-none px-4 text-voice hover:text-voice"
          >
            {isAdding ? (
              <Spinner size={18} />
            ) : (
              <HugeiconsIcon icon={FingerPrintAddIcon} size={20} strokeWidth={1.8} aria-hidden />
            )}
            <span className="flex-1 text-left">
              {passkeys?.length ? "Ajouter une clé sur cet appareil" : "Créer une clé d'accès"}
            </span>
          </Button>
        </div>
      </AutoHeight>

      <div className="flex justify-end px-1">
        <SavedStatus show={justAdded}>Clé d&apos;accès ajoutée</SavedStatus>
      </div>
      {error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {getAuthErrorMessage(error)}
        </p>
      )}
      <p className="px-1 text-sm text-pretty text-muted-foreground">
        Connectez-vous avec votre empreinte, votre visage ou le code de votre appareil : rien à taper, et une clé ne
        fonctionne que sur cette application, jamais sur un site imitateur.
      </p>
    </div>
  )
}

function PasskeyRow({ passkey, onRemove }: { passkey: PasskeyRowData; onRemove: () => void }) {
  const name = passkey.name || "Clé d'accès"
  const details = [
    `Ajoutée le ${DATE_FORMAT.format(new Date(passkey.createdAt))}`,
    passkey.backedUp ? "synchronisée" : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="flex items-center gap-3 py-2.5 pr-2 pl-4">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-voice/10 text-voice">
        <HugeiconsIcon icon={FingerPrintIcon} size={18} strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-xs text-muted-foreground">{details}</p>
      </div>
      <ConfirmDialog
        trigger={<HugeiconsIcon icon={Delete02Icon} size={18} strokeWidth={2} />}
        triggerLabel={`Supprimer la clé « ${name} »`}
        triggerClassName="hover:text-destructive"
        title="Supprimer cette clé d'accès ?"
        description={`« ${name} » ne permettra plus de vous connecter. Sur vos appareils de confiance, votre adresse email suffit ; ailleurs, votre mot de passe.`}
        confirmLabel="Supprimer"
        onConfirm={onRemove}
      />
    </div>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="rounded-3xl border bg-card px-4 py-3 text-sm text-muted-foreground">{children}</p>
}
