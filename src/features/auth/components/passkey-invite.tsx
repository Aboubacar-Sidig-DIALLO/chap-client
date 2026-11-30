"use client"

import { useState, useSyncExternalStore } from "react"
import { AnimatePresence, motion } from "motion/react"
import { FingerPrintIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { blur, ReducedMotionConfig, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { isAdmin } from "@/features/admin/lib/roles"
import { authClient } from "@/lib/auth-client"
import { type AuthError, getAuthErrorMessage } from "../lib/errors"
import { currentDeviceName, isPasskeyCancellation, isPasskeySupported } from "../lib/passkeys"
import type { SessionUser } from "./session-gate"

/** « Plus tard » : la proposition revient après ce délai. */
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000
const SNOOZE_STORAGE_KEY = "chapchap:passkey-invite-snoozed-at"

function readSnoozedAt() {
  try {
    return Number(localStorage.getItem(SNOOZE_STORAGE_KEY)) || 0
  } catch {
    return 0
  }
}

function storeSnoozedAt(time: number) {
  try {
    localStorage.setItem(SNOOZE_STORAGE_KEY, String(time))
  } catch {
    // Stockage indisponible : la proposition reviendra au prochain chargement.
  }
}

/**
 * Sur l'accueil, tant que le compte n'a aucune clé d'accès : proposer d'en
 * créer une, en un geste. La fenêtre du système ne s'ouvre qu'au clic sur
 * « Créer ». Une fois la clé créée, la carte s'efface d'elle-même.
 */
export function PasskeyInvite({ user }: { user: SessionUser }) {
  const isSupported = useSyncExternalStore(
    () => () => {},
    isPasskeySupported,
    () => false
  )
  const { data: session } = authClient.useSession()
  // Un administrateur garde son mot de passe, et une session « en tant que » n'ajoute pas de clé :
  // rien à proposer, rien à demander au serveur.
  if (!isSupported || isAdmin(user) || session?.session.impersonatedBy) return null
  return <PasskeyInviteCard />
}

function PasskeyInviteCard() {
  const { data: passkeys } = authClient.useListPasskeys()
  const [snoozedAt, setSnoozedAt] = useState(readSnoozedAt)
  // Lu une fois : la proposition ne réapparaît pas en pleine session.
  const [now] = useState(Date.now)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)
  const unfold = useTempoTransition(transition.disclosure)

  const isVisible = passkeys !== null && passkeys !== undefined && passkeys.length === 0 && now - snoozedAt >= SNOOZE_MS

  function snooze() {
    const time = Date.now()
    storeSnoozedAt(time)
    setSnoozedAt(time)
  }

  async function create() {
    setIsCreating(true)
    setError(null)
    const { error: addError } = await authClient.passkey.addPasskey({ name: currentDeviceName() })
    setIsCreating(false)
    if (addError && !isPasskeyCancellation(addError as AuthError)) setError(addError as AuthError)
  }

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {isVisible && (
          <motion.div
            key="passkey-invite"
            initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
            animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
            exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
            transition={unfold}
            className="overflow-hidden"
          >
            <section
              aria-label="Connexion par clé d'accès"
              className="flex flex-col gap-3 rounded-3xl border bg-card p-4 md:rounded-2xl md:p-3.5"
            >
              <div className="flex gap-3">
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-voice/12 text-voice md:size-9"
                >
                  <HugeiconsIcon icon={FingerPrintIcon} size={20} strokeWidth={1.8} />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold">Entrez d&apos;un simple regard</p>
                  <p className="text-sm text-pretty text-muted-foreground md:text-xs md:leading-relaxed">
                    Créez une clé d&apos;accès : la prochaine fois, votre empreinte ou votre visage suffira.
                  </p>
                </div>
              </div>
              {error && (
                <p role="alert" className="text-xs text-destructive">
                  {getAuthErrorMessage(error)}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={snooze} disabled={isCreating}>
                  Plus tard
                </Button>
                <Button size="sm" onClick={() => void create()} disabled={isCreating}>
                  {isCreating && <Spinner size={14} />}
                  Créer
                </Button>
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}
