"use client"

import { useEffect, useEffectEvent, useState } from "react"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { Alert02Icon, CallEnd01Icon, Call02Icon, HeadsetIcon, UserRemove01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { SessionGate } from "@/features/auth/components/session-gate"
import { JOIN_CALL_PARAM, ROUTES } from "@/features/auth/lib/routes"
import { useSocialEvents } from "@/features/social/hooks/use-social-events"
import { ApiError, getErrorMessage } from "@/lib/api"
import { PAGE_ENTRANCE } from "@/lib/motion"
import { callInviteesApi } from "../lib/api"
import type { CallInvitePreview } from "../types"
import { CallInviteRoom, type CallInviteOutcome } from "./call-invite-room"

type Screen =
  | { kind: "loading" }
  | { kind: "ready"; preview: CallInvitePreview }
  | { kind: "call"; preview: CallInvitePreview }
  | { kind: "ended" }
  | { kind: "removed" }
  | { kind: "left"; error: string | null; preview: CallInvitePreview }
  | { kind: "gone"; message: string }

function isGoneError(error: unknown): error is ApiError {
  return error instanceof ApiError && (error.status === 410 || error.status === 400)
}

/**
 * Page d'une invitation à un appel entre amis (`/appel-invite/<jeton>`) :
 * aperçu, entrée dans l'appel, puis sa fin — sans accéder à leur conversation.
 */
export function CallInvitePage() {
  const { token } = useParams<{ token: string }>()
  return (
    <SessionGate>
      {() => <CallInvite key={token} token={token} />}
    </SessionGate>
  )
}

function CallInvite({ token }: { token: string }) {
  const searchParams = useSearchParams()
  const shouldAutoJoin = searchParams.get(JOIN_CALL_PARAM) === "appel"
  const [screen, setScreen] = useState<Screen>({ kind: "loading" })
  const [isJoining, setIsJoining] = useState(false)

  const load = useEffectEvent(async (): Promise<Screen> => {
    try {
      const preview = await callInviteesApi.preview(token)
      // Hôte d’un appel à plusieurs, ou lien avec ?rejoindre=1 : entrer tout de suite.
      if (preview.isHost || shouldAutoJoin) return { kind: "call", preview }
      return { kind: "ready", preview }
    } catch (error) {
      return isGoneError(error)
        ? { kind: "gone", message: error.message }
        : { kind: "gone", message: getErrorMessage(error) }
    }
  })

  useEffect(() => {
    let isCurrent = true
    void load().then((next) => isCurrent && setScreen(next))
    return () => {
      isCurrent = false
    }
  }, [])

  // L’hôte a raccroché pendant l’aperçu : passer à l’écran de fin, sans tenter d’entrer.
  useSocialEvents({
    onCallChanged: ({ conversation, call }) => {
      if (call !== null) return
      if (conversation.type !== "call-invite" || conversation.token !== token) return
      setScreen((current) =>
        current.kind === "ready" || current.kind === "loading" ? { kind: "ended" } : current
      )
    },
  })

  function handleOutcome(preview: CallInvitePreview, outcome: CallInviteOutcome) {
    // Hôte qui raccroche : c’est une fin d’appel pour tous, pas un simple départ.
    if (outcome.reason === "ended" || (outcome.reason === "left" && preview.isHost)) {
      setScreen({ kind: "ended" })
      return
    }
    if (outcome.reason === "removed") setScreen({ kind: "removed" })
    else setScreen({ kind: "left", error: outcome.error, preview })
  }

  if (screen.kind === "call") {
    return (
      <CallInviteRoom
        token={token}
        preview={screen.preview}
        onOutcome={(outcome) => handleOutcome(screen.preview, outcome)}
      />
    )
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[radial-gradient(70%_50%_at_50%_20%,color-mix(in_oklch,var(--voice)_10%,transparent),transparent_70%)] px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Effect {...PAGE_ENTRANCE} className="flex w-full max-w-sm flex-col items-center gap-6 text-center">
        {screen.kind === "loading" && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner size={16} /> Chargement de l&apos;invitation…
          </p>
        )}
        {screen.kind === "ready" && (
          <ReadyPreview
            preview={screen.preview}
            isJoining={isJoining}
            onJoin={() => {
              setIsJoining(true)
              setScreen({ kind: "call", preview: screen.preview })
            }}
          />
        )}
        {screen.kind === "left" && (
          <Outcome
            icon={Call02Icon}
            title="Vous avez quitté l'appel"
            description={screen.error ?? "Vous pouvez y revenir tant que l'appel dure."}
            action={
              <Button
                size="lg"
                className="h-12 w-full bg-voice text-voice-foreground hover:bg-voice/90"
                onClick={() => setScreen({ kind: "call", preview: screen.preview })}
              >
                <HugeiconsIcon icon={HeadsetIcon} strokeWidth={2} data-icon="inline-start" />
                Rejoindre à nouveau
              </Button>
            }
          />
        )}
        {screen.kind === "ended" && (
          <Outcome
            icon={CallEnd01Icon}
            title="L'appel est terminé"
            description="L'appel est terminé pour tout le monde. Aucun groupe ni amitié n'a été créé."
          />
        )}
        {screen.kind === "removed" && (
          <Outcome
            icon={UserRemove01Icon}
            title="Vous avez été retiré de l'appel"
            description="Votre participation à cet appel a pris fin."
          />
        )}
        {screen.kind === "gone" && (
          <Outcome icon={Alert02Icon} title="Invitation terminée" description={screen.message} />
        )}
      </Effect>
    </main>
  )
}

function ReadyPreview({
  preview,
  isJoining,
  onJoin,
}: {
  preview: CallInvitePreview
  isJoining: boolean
  onJoin: () => void
}) {
  const description = preview.isHost
    ? `Vous lancez un appel avec ${preview.peerName}. Aucun groupe n'est créé.`
    : `${preview.inviterName} vous invite à rejoindre son appel avec ${preview.peerName}${
        preview.participantCount > 0 ? ` · ${preview.participantCount} déjà là` : ""
      }. Aucun groupe n'est créé.`

  return (
    <>
      <span aria-hidden className="grid size-20 place-items-center rounded-[1.75rem] bg-voice/15 text-voice">
        <HugeiconsIcon icon={HeadsetIcon} size={34} strokeWidth={1.8} />
      </span>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{preview.title}</h1>
        <p className="text-sm text-balance text-muted-foreground">{description}</p>
      </div>
      <Button
        size="lg"
        disabled={isJoining}
        onClick={onJoin}
        className="h-12 w-full bg-voice text-base text-voice-foreground hover:bg-voice/90"
      >
        {isJoining ? <Spinner /> : <HugeiconsIcon icon={HeadsetIcon} strokeWidth={2} data-icon="inline-start" />}
        {preview.isHost ? "Entrer dans l'appel" : "Rejoindre l'appel"}
      </Button>
      <Link href={ROUTES.home} className={buttonVariants({ variant: "ghost", className: "text-muted-foreground" })}>
        Retour à l&apos;accueil
      </Link>
    </>
  )
}

function Outcome({
  icon,
  title,
  description,
  action,
}: {
  icon: typeof CallEnd01Icon
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <>
      <span aria-hidden className="grid size-20 place-items-center rounded-[1.75rem] bg-muted text-muted-foreground">
        <HugeiconsIcon icon={icon} size={34} strokeWidth={1.8} />
      </span>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        <p role="status" className="text-sm text-balance text-muted-foreground">
          {description}
        </p>
      </div>
      {action}
      <Link href={ROUTES.home} className={buttonVariants({ variant: "outline", size: "lg", className: "h-12 w-full" })}>
        Retour à l&apos;accueil
      </Link>
    </>
  )
}
