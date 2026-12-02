"use client"

import { useRemainingTime } from "@/features/chat/hooks/use-remaining-time"
import { formatCountdown, msUntilNextTick } from "../lib/countdown"
import { formatDissolution, lifetimePhase } from "../lib/group-lifetime"

/**
 * Le compte à rebours d'un groupe éphémère jusqu'à `expiresAt` (ISO 8601) :
 * le temps qui reste (« 4 h 5 min », puis « 12:05 »), sa phase, et la date
 * fixe de la fin (« demain à 06:00 ») pour les lecteurs d'écran. L'écran ne
 * se réveille que lorsque le libellé change.
 */
export function useLifetimeCountdown(expiresAt: string) {
  const remainingMs = useRemainingTime(expiresAt, msUntilNextTick)
  const end = Date.parse(expiresAt)
  // L'instant de la dernière mise à jour, sans relire l'horloge pendant le rendu.
  const now = new Date(end - remainingMs)
  return {
    remainingMs,
    phase: lifetimePhase(remainingMs),
    /** À zéro, le serveur dissout le groupe au plus tard une demi-minute après. */
    isOver: remainingMs <= 0,
    countdown: formatCountdown(remainingMs),
    endsAt: formatDissolution(new Date(end), now),
  }
}
