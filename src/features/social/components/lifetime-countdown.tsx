"use client"

import { HourglassIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import { useLifetimeCountdown } from "../hooks/use-lifetime-countdown"
import type { LifetimePhase } from "../lib/group-lifetime"

/** La couleur dit l'urgence : la voix, puis l'ambre la dernière heure, le rouge la dernière minute. */
export const LIFETIME_PHASE_CLASS: Record<LifetimePhase, string> = {
  calm: "text-voice",
  soon: "text-amber-700 dark:text-amber-300",
  final: "text-destructive",
}

interface LifetimeCountdownProps {
  expiresAt: string
  /** `compact` : « 4 h 5 min » (une liste) ; `sentence` : « Se dissout dans 4 h 5 min ». */
  variant?: "compact" | "sentence"
  className?: string
}

/**
 * Le compte à rebours d'un groupe éphémère (ou d'un ami tempo), qui s'affine à l'approche de la
 * fin (« 2 j 5 h », « 4 h 5 min », puis « 12:05 » à la seconde). Les lecteurs
 * d'écran entendent la date fixe de la fin, pas chaque seconde qui passe.
 */
export function LifetimeCountdown({ expiresAt, variant = "compact", className }: LifetimeCountdownProps) {
  const { phase, isOver, countdown, endsAt } = useLifetimeCountdown(expiresAt)
  const label = isOver ? "Dissolution…" : variant === "sentence" ? `Se dissout dans ${countdown}` : countdown

  return (
    <time
      dateTime={expiresAt}
      aria-label={isOver ? "Dissolution en cours" : `Se dissout ${endsAt}`}
      title={`Se dissout ${endsAt}, avec sa conversation et ses messages`}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 tabular-nums transition-colors duration-500",
        phase !== "calm" && "font-medium",
        LIFETIME_PHASE_CLASS[phase],
        className
      )}
    >
      <HugeiconsIcon
        icon={HourglassIcon}
        size={13}
        strokeWidth={2}
        aria-hidden
        className={cn("shrink-0", phase === "final" && "animate-hourglass")}
      />
      <span aria-hidden>{label}</span>
    </time>
  )
}
