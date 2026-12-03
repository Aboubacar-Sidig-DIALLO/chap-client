/**
 * Appel éclair : un appel dont on choisit la durée avant de le lancer, avec
 * un minuteur visible de tous, et qui se termine tout seul. Bornes à garder
 * synchronisées avec le serveur (`sse/src/call/flash-call.ts`), qui les
 * vérifie et met fin à l'appel à l'heure dite.
 */

/** Durées proposées (minutes) : du point express à l'heure, au plus. */
export const FLASH_CALL_DURATIONS = [5, 10, 15, 30, 60] as const

export type FlashCallDuration = (typeof FLASH_CALL_DURATIONS)[number]

/** Durée choisie d'office : un vrai point rapide. */
export const DEFAULT_FLASH_CALL_MINUTES: FlashCallDuration = 10

/** Avant la fin, ce délai où le minuteur passe à l'ambre et où l'on prévient : le temps de conclure. */
export const FLASH_WARNING_MS = 60_000

/** Les dernières secondes : le minuteur palpite. */
export const FLASH_FINAL_MS = 10_000

/** Secondes avant la fin où un top retentit, comme un signal horaire : 3, 2, 1… */
export const FLASH_PIP_SECONDS = [3, 2, 1] as const

/** « 10 min », « 1 h ». */
export function formatFlashDuration(minutes: number) {
  return minutes >= 60 ? `${minutes / 60} h` : `${minutes} min`
}
