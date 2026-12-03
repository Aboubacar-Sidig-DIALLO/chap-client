"use client"

import { useEffect, useState } from "react"
import { formatElapsed } from "./use-elapsed"

export interface Countdown {
  remainingMs: number
  /** « 4:07 » */
  label: string
}

/** Temps restant jusqu'à `endsAt` (date ISO), mis à jour chaque seconde ; `null` sans échéance. */
export function useCountdown(endsAt: string | null): Countdown | null {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!endsAt) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [endsAt])

  if (!endsAt) return null
  const remainingMs = Math.max(0, Date.parse(endsAt) - now)
  // Arrondi au-dessus : « 0:01 » jusqu'au bout, « 0:00 » à l'heure dite.
  return { remainingMs, label: formatElapsed(Math.ceil(remainingMs / 1000)) }
}
