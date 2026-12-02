import type { DateWindow } from "@/features/scheduled/lib/schedule-calendar"
import { formatDayAndTime, MIN_SCHEDULE_DELAY_MS } from "@/features/scheduled/lib/schedule-time"

const MINUTE_MS = 60 * 1000
const DAY_MS = 24 * 60 * MINUTE_MS

/**
 * Un appel se prévoit librement : au plus tôt dans une minute, comme l'envoi
 * programmé, et jusqu'à un an à l'avance — à garder synchronisé avec le
 * serveur (`sse/src/social/scheduled-call.ts`).
 */
export const CALL_WINDOW: DateWindow = { minMs: MIN_SCHEDULE_DELAY_MS, maxMs: 366 * DAY_MS }

/** Dix minutes avant, l'appel est imminent : la carte s'anime pour qu'on s'y prépare. */
export const CALL_SOON_MS = 10 * MINUTE_MS

/**
 * Où en est un appel prévu :
 * - `later` : il reste du temps ;
 * - `soon` : dans moins de dix minutes ;
 * - `now` : c'est l'heure (il sonne chez tous).
 */
export type CallPhase = "later" | "soon" | "now"

export function callPhase(remainingMs: number): CallPhase {
  if (remainingMs <= 0) return "now"
  if (remainingMs <= CALL_SOON_MS) return "soon"
  return "later"
}

/** « aujourd'hui à 20:00 », « demain à 09:00 », « samedi à 20:00 » : à l'heure de l'appareil. */
export function formatCallTime(at: Date, now: Date) {
  return formatDayAndTime(at, now)
}

/** La raison pour laquelle l'appel ne peut pas être prévu à cette heure, ou `null`. */
export function scheduledCallError(at: Date, now: Date): string | null {
  const delay = at.getTime() - now.getTime()
  if (Number.isNaN(delay)) return "Choisissez un jour et une heure"
  if (delay < CALL_WINDOW.minMs) return "Choisissez une heure au moins une minute plus tard"
  if (delay > CALL_WINDOW.maxMs) return "Choisissez une heure dans l'année qui vient"
  return null
}
