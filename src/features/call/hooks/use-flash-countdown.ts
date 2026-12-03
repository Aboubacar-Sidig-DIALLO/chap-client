"use client"

import { FLASH_FINAL_MS, FLASH_WARNING_MS, formatFlashDuration } from "../lib/flash-call"
import type { CallFlash } from "../types"
import { formatElapsed } from "./use-elapsed"
import { useCountdown } from "./use-countdown"

export interface FlashCountdown {
  /** Le minuteur tourne (l'appel a commencé) ; sinon, il attend la réponse. */
  isRunning: boolean
  /** « 4:07 » ; avant la réponse, la durée entière (« 5:00 »). */
  label: string
  /** Secondes restantes (arrondies au-dessus) ; avant la réponse, la durée entière. */
  remainingSeconds: number
  /** « 5 min » */
  plannedLabel: string
  /** Part du temps qui reste, de 1 à 0. */
  progress: number
  /** La dernière minute : le temps de conclure. */
  isEnding: boolean
  /** Les dernières secondes. */
  isFinal: boolean
  /** Pour les lecteurs d'écran : « Appel éclair, se termine dans 4:07 ». */
  description: string
}

/** L'état du minuteur d'un appel éclair, mis à jour chaque seconde. */
export function useFlashCountdown(flash: CallFlash): FlashCountdown {
  const countdown = useCountdown(flash.endsAt)
  const plannedLabel = formatFlashDuration(Math.round(flash.durationMs / 60_000))
  const remainingMs = countdown?.remainingMs ?? flash.durationMs
  const remainingSeconds = Math.ceil(remainingMs / 1000)
  const isRunning = countdown !== null

  return {
    isRunning,
    label: formatElapsed(remainingSeconds),
    remainingSeconds,
    plannedLabel,
    progress: Math.min(1, remainingMs / flash.durationMs),
    isEnding: isRunning && remainingMs <= FLASH_WARNING_MS,
    isFinal: isRunning && remainingMs <= FLASH_FINAL_MS,
    description: countdown
      ? `Appel éclair, se termine dans ${countdown.label}`
      : `Appel éclair de ${plannedLabel}, le minuteur démarre à la réponse`,
  }
}
