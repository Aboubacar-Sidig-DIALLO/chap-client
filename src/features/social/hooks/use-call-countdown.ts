"use client"

import { useRemainingTime } from "@/features/chat/hooks/use-remaining-time"
import { countdownParts, formatCountdown, msUntilNextSecond, msUntilNextTick } from "../lib/countdown"
import { callPhase, formatCallTime } from "../lib/scheduled-call"

/**
 * Le compte à rebours d'un appel prévu à `at` (ISO 8601) : ses cases
 * (« 01 h 12 min 05 s »), sa forme courte (« 1 h 12 min »), sa phase, et
 * l'heure fixe de l'appel. `detailed` : rafraîchi chaque seconde (les cases
 * montrent les secondes) ; sinon seulement quand la forme courte change.
 */
export function useCallCountdown(at: string, { detailed = false } = {}) {
  const remainingMs = useRemainingTime(at, detailed ? msUntilNextSecond : msUntilNextTick)
  const time = Date.parse(at)
  // L'instant de la dernière mise à jour, sans relire l'horloge pendant le rendu.
  const now = new Date(time - remainingMs)
  return {
    remainingMs,
    phase: callPhase(remainingMs),
    parts: countdownParts(remainingMs),
    countdown: formatCountdown(remainingMs),
    time: formatCallTime(new Date(time), now),
  }
}
