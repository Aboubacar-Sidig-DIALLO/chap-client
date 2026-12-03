import { formatDayAndTime } from "@/features/scheduled/lib/schedule-time"
import type { GroupMute, MuteDuration } from "../types"

/**
 * Sourdine d'un groupe — les mêmes règles côté serveur
 * (`sse/src/social/group-mute.ts`), qui calcule la fin à son heure.
 *
 * Le mode calme fait taire toute l'application ; la sourdine, un seul groupe
 * trop bavard. Ses messages arrivent et se comptent toujours, mais sans
 * notification, annonce ni sonnerie. Une mention passe quand même.
 */

const HOUR_MS = 60 * 60 * 1000

export interface MuteChoice {
  id: MuteDuration
  title: string
  /** Durée en millisecondes ; `null` : pour toujours. */
  durationMs: number | null
}

/** Les durées proposées, d'un geste. */
export const MUTE_CHOICES: readonly MuteChoice[] = [
  { id: "8h", title: "Pendant 8 heures", durationMs: 8 * HOUR_MS },
  { id: "1w", title: "Pendant 1 semaine", durationMs: 7 * 24 * HOUR_MS },
  { id: "forever", title: "Toujours", durationMs: null },
]

/** La sourdine est-elle en cours à `now` ? Échue, elle ne compte plus (sans attendre le serveur). */
export function isMuted(mute: GroupMute | null, now: number): boolean {
  return mute !== null && (mute.until === null || Date.parse(mute.until) > now)
}

/** « jusqu'à demain à 06:00 », « jusqu'à ce que vous les réactiviez ». */
function untilLabel(until: Date | null, now: Date) {
  return until ? `jusqu'à ${formatDayAndTime(until, now)}` : "jusqu'à ce que vous les réactiviez"
}

/** Ce que promet un choix, avant de le faire : « Jusqu'à aujourd'hui à 20:41 ». */
export function describeChoice(choice: MuteChoice, now: Date) {
  const until = choice.durationMs === null ? null : new Date(now.getTime() + choice.durationMs)
  return capitalize(untilLabel(until, now))
}

/** L'état des notifications du groupe, en une ligne. */
export function describeMute(mute: GroupMute | null, now: Date) {
  if (!isMuted(mute, now.getTime())) return "Activées"
  return `Coupées ${untilLabel(mute?.until ? new Date(mute.until) : null, now)}`
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
