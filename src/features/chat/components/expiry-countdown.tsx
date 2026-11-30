"use client"

import { HourglassIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import { useRemainingTime } from "../hooks/use-remaining-time"
import { MESSAGE_TTL_MS } from "../lib/config"
import {
  expiryPhase,
  formatRemaining,
  formatRemainingLong,
  type MessageLifetime,
} from "../lib/expiry"

const PHASE_CLASS = {
  calm: "text-muted-foreground",
  soon: "text-amber-600 dark:text-amber-400",
  final: "text-destructive",
} as const

const RULE = "Les messages disparaissent une heure après avoir été vus"

interface ExpiryCountdownProps {
  lifetime: MessageLifetime
  /** Ses propres messages : en attente, ils attendent leurs destinataires. */
  isOwn: boolean
  className?: string
}

/**
 * « ⏳ 42 min » sous une suite de messages : le temps qu'il reste avant que
 * le premier d'entre eux disparaisse. Le compte à rebours attend son
 * destinataire : tant qu'il n'a rien vu, rien ne s'écoule.
 */
export function ExpiryCountdown({ lifetime, isOwn, className }: ExpiryCountdownProps) {
  if (lifetime.isWaiting) return <WaitingCountdown isOwn={isOwn} className={className} />
  // Une nouvelle échéance repart d'un décompte neuf.
  return <RunningCountdown key={lifetime.endsAt} expiresAt={lifetime.endsAt} className={className} />
}

/**
 * Pas encore vu : envoyé, il attend ses destinataires (« en attente ») ;
 * reçu, il promet son heure entière (« 1 h »), qui démarre à la lecture.
 */
function WaitingCountdown({ isOwn, className }: { isOwn: boolean; className?: string }) {
  const description = isOwn
    ? "Le compte à rebours démarrera quand il aura été vu"
    : `Disparaîtra ${formatRemainingLong(MESSAGE_TTL_MS)} après votre lecture`

  return (
    <span
      aria-label={description}
      title={`${description}. ${RULE}.`}
      className={cn("flex items-center gap-1 text-muted-foreground", className)}
    >
      <HugeiconsIcon icon={HourglassIcon} size={12} strokeWidth={2} aria-hidden className="shrink-0 opacity-70" />
      {isOwn ? "en attente" : formatRemaining(MESSAGE_TTL_MS)}
    </span>
  )
}

/**
 * Discret tant qu'il reste du temps, il se fait explicite sous 10 minutes
 * (« disparaît dans 4 min »), puis compte les secondes. Pas d'annonce vocale
 * à chaque changement : le libellé complet est lu quand on y arrive.
 */
function RunningCountdown({ expiresAt, className }: { expiresAt: string; className?: string }) {
  const remainingMs = useRemainingTime(expiresAt)
  const phase = expiryPhase(remainingMs)

  return (
    <time
      dateTime={expiresAt}
      aria-label={`Disparaît dans ${formatRemainingLong(remainingMs)}`}
      title={RULE}
      className={cn("flex items-center gap-1 tabular-nums transition-colors duration-500", PHASE_CLASS[phase], className)}
    >
      <HugeiconsIcon
        icon={HourglassIcon}
        size={12}
        strokeWidth={2}
        aria-hidden
        className={cn("shrink-0", phase === "final" && "animate-hourglass")}
      />
      {phase === "calm" ? formatRemaining(remainingMs) : `disparaît dans ${formatRemaining(remainingMs)}`}
    </time>
  )
}
