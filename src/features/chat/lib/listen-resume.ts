import type { ChatMessage } from "../types"

/** On reprend un peu avant l'endroit atteint, pour retrouver le fil de la phrase. */
const REWIND_MS = 2000
/** En deçà, la reprise n'apporte rien : le vocal repart du début. */
const MIN_RESUME_MS = 3000

/**
 * Où reprendre l'écoute d'un vocal reçu (ms depuis le début), d'après la
 * progression enregistrée par le serveur : un vocal de 2 min écouté jusqu'à
 * 1:10 reprend à 1:08. `0` s'il n'a pas été entamé, ou déjà écouté en entier.
 */
export function getResumePositionMs(message: ChatMessage, userId: string, durationMs: number) {
  const hasFinished = message.listenedBy.some((user) => user.id === userId)
  if (message.author.id === userId || hasFinished || durationMs <= 0) return 0

  const percent = message.listenProgress.find((item) => item.user.id === userId)?.percent ?? 0
  return resumePositionMs(percent, durationMs)
}

/** Où reprendre un vocal écouté jusqu'à `percent` % (voir `getResumePositionMs`). */
export function resumePositionMs(percent: number, durationMs: number) {
  if (percent <= 0 || percent >= 100 || durationMs <= 0) return 0

  const reachedMs = (percent / 100) * durationMs
  return reachedMs < MIN_RESUME_MS ? 0 : Math.round(reachedMs - REWIND_MS)
}
