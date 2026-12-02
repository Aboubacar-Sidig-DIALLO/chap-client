/**
 * Comptes à rebours de l'accueil et des groupes : la fin d'un groupe
 * éphémère, l'heure d'un appel prévu. Toujours arrondis vers le haut : on
 * n'annonce jamais moins de temps qu'il n'en reste.
 */

const SECOND_MS = 1000
const MINUTE_MS = 60 * SECOND_MS
const HOUR_MS = 60 * MINUTE_MS
const DAY_MINUTES = 24 * 60

/** « 2 j 5 h », « 4 h 5 min », puis « 12:05 » la dernière heure. */
export function formatCountdown(remainingMs: number) {
  const ms = Math.max(0, remainingMs)
  if (ms < HOUR_MS) {
    const seconds = Math.ceil(ms / SECOND_MS)
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
  }
  const minutes = Math.ceil(ms / MINUTE_MS)
  const days = Math.floor(minutes / DAY_MINUTES)
  const hours = Math.floor((minutes % DAY_MINUTES) / 60)
  const rest = minutes % 60
  if (days > 0) return hours > 0 ? `${days} j ${hours} h` : `${days} j`
  return rest > 0 ? `${hours} h ${rest} min` : `${hours} h`
}

/** Une case du compte à rebours détaillé : « 05 » et son unité, « min ». */
export interface CountdownPart {
  value: number
  unit: "j" | "h" | "min" | "s"
}

/**
 * Le temps qui reste, en trois cases : jours, heures, minutes au-delà d'un
 * jour ; heures, minutes, secondes ensuite.
 */
export function countdownParts(remainingMs: number): CountdownPart[] {
  const seconds = Math.ceil(Math.max(0, remainingMs) / SECOND_MS)
  if (seconds >= DAY_MINUTES * 60) {
    const minutes = Math.ceil(seconds / 60)
    return [
      { value: Math.floor(minutes / DAY_MINUTES), unit: "j" },
      { value: Math.floor((minutes % DAY_MINUTES) / 60), unit: "h" },
      { value: minutes % 60, unit: "min" },
    ]
  }
  return [
    { value: Math.floor(seconds / 3600), unit: "h" },
    { value: Math.floor((seconds % 3600) / 60), unit: "min" },
    { value: seconds % 60, unit: "s" },
  ]
}

/**
 * Dans combien de temps un compte à rebours change : à la minute tant qu'il
 * reste plus d'une heure, puis à la seconde. Rien à attendre une fois à zéro.
 */
export function msUntilNextTick(remainingMs: number) {
  return msUntilNext(remainingMs, remainingMs > HOUR_MS ? MINUTE_MS : SECOND_MS)
}

/** Chaque seconde, pour un compte à rebours détaillé qui affiche les secondes. */
export function msUntilNextSecond(remainingMs: number) {
  return msUntilNext(remainingMs, SECOND_MS)
}

function msUntilNext(remainingMs: number, step: number) {
  if (remainingMs <= 0) return null
  // Arrondi vers le haut : il change en passant sous le multiple inférieur.
  return Math.max((remainingMs % step || step) + 5, 50)
}
