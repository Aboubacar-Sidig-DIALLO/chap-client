"use client"

import { FlashIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import { useFlashCountdown } from "../hooks/use-flash-countdown"
import type { CallFlash } from "../types"
import { CountdownDigits } from "./countdown-digits"

const RING_RADIUS = 7
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

interface FlashTimerProps {
  flash: CallFlash
  /**
   * `pill` : pastille avec un anneau qui se vide (mini-appel) ;
   * `inline` : quelques mots dans une ligne de texte (bandeau, accueil).
   * Sur la scène, c'est `FlashCountdown` qui le montre en grand.
   */
  variant?: "pill" | "inline"
  className?: string
}

/**
 * Minuteur compact d'un appel éclair : le temps restant, qui passe à l'ambre
 * la dernière minute et palpite les dernières secondes. Tant que l'appel
 * sonne, il annonce la durée prévue (« ⚡ 10 min ») : le minuteur partira à la réponse.
 */
export function FlashTimer({ flash, variant = "pill", className }: FlashTimerProps) {
  const { isRunning, remainingSeconds, plannedLabel, progress, isEnding, isFinal, description } =
    useFlashCountdown(flash)
  // Le temps restant défile chiffre par chiffre ; avant la réponse, la durée prévue (« 5 min »).
  const text = isRunning ? <CountdownDigits seconds={remainingSeconds} /> : plannedLabel
  const tone = isEnding ? "text-amber-600 dark:text-amber-400" : "text-voice"

  if (variant === "inline") {
    return (
      <span
        role="timer"
        aria-label={description}
        className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums transition-colors", tone, className)}
      >
        <HugeiconsIcon icon={FlashIcon} size={12} strokeWidth={2.2} aria-hidden className="shrink-0" />
        {text}
      </span>
    )
  }

  return (
    <span
      role="timer"
      aria-label={description}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full py-0.5 pr-2 pl-1 text-xs font-semibold tabular-nums transition-colors duration-500",
        isEnding ? "bg-amber-500/15" : "bg-voice/10",
        tone,
        isFinal && "motion-safe:animate-pulse",
        className
      )}
    >
      <span aria-hidden className="relative grid size-4.5 place-items-center">
        {/* L'anneau se vide à mesure que le temps passe. */}
        <svg viewBox="0 0 18 18" className="absolute inset-0 size-full -rotate-90">
          <circle cx="9" cy="9" r={RING_RADIUS} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth={2} />
          <circle
            cx="9"
            cy="9"
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - progress)}
            className="transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        </svg>
        <HugeiconsIcon icon={FlashIcon} size={9} strokeWidth={2.5} />
      </span>
      {text}
    </span>
  )
}
