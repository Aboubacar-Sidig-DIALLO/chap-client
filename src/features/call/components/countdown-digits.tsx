"use client"

import { SlidingNumber } from "@animate-ui/react/primitives/texts/sliding-number"
import { cn } from "@/lib/utils"

/**
 * Temps restant en « minutes:secondes » (« 4:07 »), dont chaque chiffre
 * défile en douceur quand il change (Animate UI `SlidingNumber`). Un appel
 * éclair dure au plus une heure : « 60:00 » au plus, jamais d'heures.
 * Purement visuel : le minuteur qui l'entoure porte le libellé accessible.
 */
export function CountdownDigits({ seconds, className }: { seconds: number; className?: string }) {
  const rest = seconds % 60

  return (
    <span aria-hidden className={cn("inline-flex items-center tabular-nums", className)}>
      <Digit number={Math.floor(seconds / 60)} />
      <span>:</span>
      {/* Dizaines et unités à part : toujours deux chiffres (« 4:07 »), chacun défile seul. */}
      <Digit number={Math.floor(rest / 10)} />
      <Digit number={rest % 10} />
    </span>
  )
}

/** Affiché tel quel à l'apparition ; seuls les changements défilent. */
function Digit({ number }: { number: number }) {
  return <SlidingNumber number={number} initiallyStable />
}
