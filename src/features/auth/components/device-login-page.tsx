"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  Alert02Icon,
  CancelCircleIcon,
  ComputerCheckIcon,
  ComputerIcon,
  Shield01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { Swap } from "@/components/motion/swap"
import { Button, buttonVariants } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { useRemainingTime } from "@/features/chat/hooks/use-remaining-time"
import { formatDuration } from "@/features/chat/lib/format"
import { authClient } from "@/lib/auth-client"
import { PAGE_ENTRANCE } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { getAuthErrorMessage } from "../lib/errors"
import { QR_LOGIN_CODE_PATTERN } from "../lib/qr-login"
import { ROUTES } from "../lib/routes"
import { SessionGate, type SessionUser } from "./session-gate"

type State =
  | { status: "checking" }
  /** L'appareil attend la réponse ; `sending` : la réponse part. */
  | { status: "confirm"; device: string; expiresAt: string; sending: boolean | null }
  | { status: "approved" }
  | { status: "denied" }
  | { status: "error"; message: string }

const EXPIRED_MESSAGE = "Ce code a expiré ou a déjà servi. Affichez-en un nouveau sur l'ordinateur, puis scannez-le."

/** Ouvert en scannant le QR code d'un ordinateur ; réservé aux utilisateurs connectés. */
export function DeviceLoginPage() {
  return <SessionGate>{(user) => <DeviceLogin user={user} />}</SessionGate>
}

/**
 * Sur le téléphone : un ordinateur demande à se connecter au compte. On voit
 * lequel (« Chrome · Windows »), sur quel compte, et l'on confirme
 * explicitement — ou l'on refuse. Une mise en garde rappelle de ne confirmer
 * que devant son propre écran : c'est ce geste qui protège le compte.
 */
function DeviceLogin({ user }: { user: SessionUser }) {
  const { code } = useParams<{ code: string }>()
  const [state, setState] = useState<State>({ status: "checking" })

  // Le code est réservé à ce téléphone dès l'ouverture (rouvrir la page ne change rien).
  useEffect(() => {
    let isCancelled = false
    async function scan() {
      if (!QR_LOGIN_CODE_PATTERN.test(code)) {
        setState({ status: "error", message: EXPIRED_MESSAGE })
        return
      }
      const { data, error } = await authClient.scanQrLogin({ code })
      if (isCancelled) return
      setState(
        data
          ? { status: "confirm", device: data.device, expiresAt: data.expiresAt, sending: null }
          : { status: "error", message: getAuthErrorMessage(error ?? {}) }
      )
    }
    void scan()
    return () => {
      isCancelled = true
    }
  }, [code])

  async function answer(approve: boolean) {
    if (state.status !== "confirm") return
    setState({ ...state, sending: approve })
    const { error } = await authClient.confirmQrLogin({ code, approve })
    setState(error ? { status: "error", message: getAuthErrorMessage(error) } : { status: approve ? "approved" : "denied" })
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Effect {...PAGE_ENTRANCE} className="w-full max-w-sm">
        <Swap swapKey={state.status} className="flex flex-col items-center gap-6 text-center">
          {state.status === "checking" && <Spinner size={24} className="text-muted-foreground" />}

          {state.status === "confirm" && (
            <ConfirmRequest
              user={user}
              device={state.device}
              expiresAt={state.expiresAt}
              sending={state.sending}
              onAnswer={(approve) => void answer(approve)}
              onExpire={() => setState({ status: "error", message: EXPIRED_MESSAGE })}
            />
          )}

          {state.status === "approved" && (
            <Outcome
              icon={ComputerCheckIcon}
              tone="success"
              title="C'est fait !"
              description="Votre ordinateur est connecté. Vous pouvez reprendre la conversation sur grand écran."
            />
          )}
          {state.status === "denied" && (
            <Outcome
              icon={CancelCircleIcon}
              tone="neutral"
              title="Connexion refusée"
              description="Rien n'a été ouvert sur l'ordinateur."
            />
          )}
          {state.status === "error" && (
            <Outcome icon={Alert02Icon} tone="warning" title="Impossible de continuer" description={state.message} />
          )}
        </Swap>
      </Effect>
    </main>
  )
}

interface ConfirmRequestProps {
  user: SessionUser
  device: string
  expiresAt: string
  /** La réponse en cours d'envoi (`true` : oui) ; `null` : aucune. */
  sending: boolean | null
  onAnswer: (approve: boolean) => void
  onExpire: () => void
}

function ConfirmRequest({ user, device, expiresAt, sending, onAnswer, onExpire }: ConfirmRequestProps) {
  const remainingMs = useRemainingTime(expiresAt)
  const isExpired = remainingMs === 0

  useEffect(() => {
    if (isExpired && sending === null) onExpire()
  }, [isExpired, sending, onExpire])

  return (
    <>
      <span className="grid size-20 place-items-center rounded-full bg-voice/10 text-voice">
        <HugeiconsIcon icon={ComputerIcon} size={38} strokeWidth={1.8} aria-hidden />
      </span>

      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">Connecter cet ordinateur ?</h1>
        <p className="text-sm text-balance text-muted-foreground">
          Un ordinateur demande à ouvrir votre compte.
        </p>
      </div>

      {/* L'appareil, puis le compte qui s'y ouvrira. */}
      <dl className="w-full divide-y overflow-hidden rounded-3xl border bg-card text-left text-sm">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <dt className="text-muted-foreground">Appareil</dt>
          <dd className="font-medium">{device}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <dt className="text-muted-foreground">Compte</dt>
          <dd className="flex min-w-0 items-center gap-2 font-medium">
            <UserAvatar user={{ id: user.id, name: user.name, avatarUrl: user.image ?? undefined }} className="size-6" />
            <span className="truncate">{user.name}</span>
          </dd>
        </div>
      </dl>

      <p className="flex items-start gap-2.5 rounded-2xl bg-amber-500/10 px-3.5 py-3 text-left text-sm text-amber-900 dark:text-amber-200">
        <HugeiconsIcon icon={Shield01Icon} size={18} strokeWidth={2} aria-hidden className="mt-px shrink-0" />
        <span>
          Ne confirmez que si vous êtes devant cet ordinateur et venez d&apos;y afficher ce code. Personne ne doit vous
          demander de le scanner.
        </span>
      </p>

      <div className="flex w-full flex-col gap-2">
        <Button size="lg" disabled={sending !== null} onClick={() => onAnswer(true)} className="h-12 text-base">
          {sending === true ? (
            <>
              <Spinner /> Connexion…
            </>
          ) : (
            "Oui, c'est moi"
          )}
        </Button>
        <Button
          size="lg"
          variant="ghost"
          disabled={sending !== null}
          onClick={() => onAnswer(false)}
          className="h-12 text-base text-muted-foreground"
        >
          {sending === false ? <Spinner /> : "Non, ce n'est pas moi"}
        </Button>
        <p className="text-xs text-muted-foreground tabular-nums" aria-live="off">
          Expire dans {formatDuration(remainingMs)}
        </p>
      </div>
    </>
  )
}

const TONES = {
  success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  neutral: "bg-muted text-muted-foreground",
  warning: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
} as const

interface OutcomeProps {
  icon: IconSvgElement
  tone: keyof typeof TONES
  title: string
  description: string
}

/** L'issue, et le chemin du retour. */
function Outcome({ icon, tone, title, description }: OutcomeProps) {
  return (
    <>
      <span role="presentation" className={cn("grid size-20 place-items-center rounded-full", TONES[tone])}>
        <HugeiconsIcon icon={icon} size={38} strokeWidth={1.8} aria-hidden />
      </span>
      <div role="status" className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        <p className="text-sm text-balance text-muted-foreground">{description}</p>
      </div>
      <Link href={ROUTES.home} className={buttonVariants({ size: "lg", variant: "outline", className: "h-12 w-full text-base" })}>
        Retour à l&apos;accueil
      </Link>
    </>
  )
}
