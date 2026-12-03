"use client"

import { CallEnd01Icon, FlashIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { motion } from "motion/react"
import { spring, useTempoTransition } from "@animate-ui/react/utils/motion"
import { cn } from "@/lib/utils"
import { useFlashCountdown } from "../hooks/use-flash-countdown"
import { CountdownDigits } from "./countdown-digits"
import type { CallFlash } from "../types"

/** « 14:32 » : l'heure à laquelle l'appel se terminera. */
const END_TIME_FORMAT = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" })

/**
 * Le minuteur d'un appel éclair, en grand sur la scène : c'est le cœur de
 * l'appel éclair, on le voit d'un coup d'œil. Grands chiffres, puis une piste
 * qui se remplit jusqu'à l'icône « raccrocher » : arrivé au bout, l'appel se
 * termine tout seul — ce que dit aussi la légende (« Fin automatique à
 * 14:32 »). Il passe à l'ambre la dernière minute (la lueur de la scène
 * aussi) et palpite les dernières secondes. Avant la réponse, il montre la
 * durée entière : il partira quand l'autre décrochera.
 */
export function FlashCountdown({ flash }: { flash: CallFlash }) {
  const { isRunning, label, remainingSeconds, plannedLabel, progress, isEnding, isFinal, description } =
    useFlashCountdown(flash)
  const pop = useTempoTransition(spring.pop)

  const caption =
    !isRunning || !flash.endsAt
      ? `Fin automatique ${plannedLabel} après la réponse`
      : isEnding
        ? `Fin automatique dans ${label}`
        : `Fin automatique à ${END_TIME_FORMAT.format(new Date(flash.endsAt))}`

  return (
    <>
      {/* La lueur de la scène vire à l'ambre la dernière minute : l'heure approche. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 -z-10 h-2/3 bg-[radial-gradient(120%_60%_at_50%_0%,color-mix(in_oklch,var(--color-amber-500)_22%,transparent),transparent_70%)] transition-opacity duration-1000",
          isEnding ? "opacity-100" : "opacity-0"
        )}
      />

      <motion.div
        role="timer"
        aria-label={`${description}. L’appel se terminera automatiquement.`}
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1, transition: pop }}
        className={cn(
          // Sous la place des annonces de la scène (« Léa a coupé votre micro ») : rien ne le recouvre.
          "mx-auto mt-12 flex flex-col items-center gap-2 transition-colors duration-500",
          isEnding ? "text-amber-600 dark:text-amber-400" : "text-voice"
        )}
      >
        <span
          aria-hidden
          className={cn(
            "flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wider uppercase transition-colors duration-500",
            isEnding ? "bg-amber-500/15" : "bg-voice/12"
          )}
        >
          <HugeiconsIcon icon={FlashIcon} size={12} strokeWidth={2.4} />
          Appel éclair
        </span>

        {/* Chaque chiffre défile quand il change : le temps s'écoule sous les yeux. */}
        <CountdownDigits
          seconds={remainingSeconds}
          className={cn(
            "text-5xl leading-none font-semibold tracking-tight transition-opacity duration-500 sm:text-6xl",
            !isRunning && "opacity-40",
            isFinal && "motion-safe:animate-pulse"
          )}
        />

        <HangUpTrack elapsed={1 - progress} isEnding={isEnding} isFinal={isFinal} />

        <span
          aria-hidden
          className={cn(
            "flex items-center gap-1.5 text-xs font-medium",
            isEnding ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"
          )}
        >
          <HugeiconsIcon icon={CallEnd01Icon} size={13} strokeWidth={2} className="shrink-0" />
          <span className="tabular-nums">{caption}</span>
        </span>
      </motion.div>
    </>
  )
}

interface HangUpTrackProps {
  /** Part du temps écoulé, de 0 à 1. */
  elapsed: number
  isEnding: boolean
  isFinal: boolean
}

/**
 * La piste du temps : elle se remplit de gauche à droite jusqu'à l'icône
 * « raccrocher », au bout. Arrivé là, l'appel prend fin — sans un mot à lire.
 * L'icône rougit les dernières secondes.
 */
function HangUpTrack({ elapsed, isEnding, isFinal }: HangUpTrackProps) {
  return (
    <span aria-hidden className="mt-1 flex items-center gap-2">
      <span className="relative h-1.5 w-40 overflow-hidden rounded-full bg-current/15 sm:w-52">
        <span
          className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-current transition-transform duration-1000 ease-linear"
          style={{ transform: `scaleX(${elapsed})` }}
        />
      </span>
      <span
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-500",
          isFinal
            ? "bg-destructive text-white shadow-md shadow-destructive/30 motion-safe:animate-pulse"
            : isEnding
              ? "bg-amber-500/20"
              : "bg-current/12"
        )}
      >
        <HugeiconsIcon icon={CallEnd01Icon} size={14} strokeWidth={2} />
      </span>
    </span>
  )
}
