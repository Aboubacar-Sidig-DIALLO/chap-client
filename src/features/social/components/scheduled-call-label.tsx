"use client"

import { CallRinging02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import { useCallCountdown } from "../hooks/use-call-countdown"

/**
 * Dans la liste des groupes : « Point hebdo dans 1 h 12 min » (ou « Appel
 * dans… » sans sujet), qui s'anime dans les dix dernières minutes. Aux
 * lecteurs d'écran, l'heure fixe de l'appel.
 */
export function ScheduledCallLabel({ at, title = null }: { at: string; title?: string | null }) {
  // Le sujet, s'il y en a un, plutôt qu'« Appel ».
  const name = title ?? "Appel"
  const { phase, countdown, time } = useCallCountdown(at)

  return (
    <span
      className={cn("flex min-w-0 items-center gap-1 font-medium text-voice", phase !== "later" && "motion-safe:animate-pulse")}
    >
      <HugeiconsIcon icon={CallRinging02Icon} size={13} strokeWidth={2} aria-hidden className="shrink-0" />
      <span aria-hidden className="truncate tabular-nums">
        {phase === "now" ? `C'est l'heure : ${name}` : `${name} dans ${countdown}`}
      </span>
      <span className="sr-only">
        {name} prévu {time}
      </span>
    </span>
  )
}
