"use client"

import { ExclamationMarkIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"

/**
 * L'importance d'un message (texte ou vocal) se dit par un « ! » — le signe que tout le monde
 * reconnaît — et la couleur `priority`, jamais par la couleur seule.
 */

/** Le « ! » seul, en blanc sur sa pastille de couleur (orbe, compteurs). */
export function ImportantMark({ size = 12, className }: { size?: number; className?: string }) {
  return <HugeiconsIcon icon={ExclamationMarkIcon} size={size} strokeWidth={3} aria-hidden className={className} />
}

/**
 * « ! Important », posé sur le bord haut d'un message marqué, du côté de son
 * auteur : lisible sans la couleur (un signe et un mot).
 */
export function ImportantBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full bg-priority py-0.5 pr-2 pl-1 text-[10.5px] leading-none font-semibold text-priority-foreground shadow-sm shadow-priority/30 ring-2 ring-background",
        className
      )}
    >
      <ImportantMark size={11} />
      Important
    </span>
  )
}
