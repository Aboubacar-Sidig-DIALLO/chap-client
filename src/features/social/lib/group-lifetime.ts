import type { DateWindow } from "@/features/scheduled/lib/schedule-calendar"
import { ceilToMinutes, formatDayAndTime } from "@/features/scheduled/lib/schedule-time"

const SECOND_MS = 1000
const MINUTE_MS = 60 * SECOND_MS
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

/**
 * Les dates de fin permises : de 15 minutes à 30 jours plus tard — à garder
 * synchronisées avec le serveur (`sse/src/social/social.constants.ts`).
 */
export const GROUP_LIFETIME_WINDOW: DateWindow = { minMs: 15 * MINUTE_MS, maxMs: 30 * DAY_MS }

/** L'heure où une soirée est finie : on se réveille, le groupe a disparu. */
const MORNING_HOUR = 6

export type LifetimeChoiceId = "tonight" | "day" | "weekend"
export type FriendshipLifetimeChoiceId = LifetimeChoiceId | "week" | "month"

export interface LifetimeChoice {
  id: LifetimeChoiceId
  /** Court, pour une pastille : « Ce soir », « 24 h »… */
  label: string
  /** En toutes lettres, pour une ligne : « Jusqu'à la fin de la soirée »… */
  title: string
  date: Date
}

export interface FriendshipLifetimeChoice {
  id: FriendshipLifetimeChoiceId
  /** Court, pour une pastille : « Ce soir », « 24 h »… */
  label: string
  /** En toutes lettres, pour une ligne : « Jusqu'à la fin de la soirée »… */
  title: string
  date: Date
}

/** `days` jours après `now`, à `hours` h pile (heure locale). */
function dayAt(now: Date, days: number, hours: number) {
  const date = new Date(now)
  date.setDate(date.getDate() + days)
  date.setHours(hours, 0, 0, 0)
  return date
}

/**
 * Les durées proposées d'un geste, selon le moment : la soirée (jusqu'au
 * petit matin), une journée, le week-end (du jeudi au samedi). Au-delà, on
 * choisit le jour et l'heure au calendrier.
 */
export function lifetimeChoices(now: Date): LifetimeChoice[] {
  // En pleine nuit, la soirée se termine ce matin même.
  const morningOffset = now.getHours() < MORNING_HOUR - 1 ? 0 : 1
  const choices: LifetimeChoice[] = [
    { id: "tonight", label: "Ce soir", title: "Jusqu'à la fin de la soirée", date: dayAt(now, morningOffset, MORNING_HOUR) },
    { id: "day", label: "24 h", title: "Pendant 24 heures", date: new Date(now.getTime() + DAY_MS) },
  ]
  const weekday = now.getDay()
  if (weekday >= 4 && weekday <= 6) {
    // Jusqu'au lundi matin.
    choices.push({ id: "weekend", label: "Week-end", title: "Jusqu'à la fin du week-end", date: dayAt(now, 8 - weekday, MORNING_HOUR) })
  }
  return choices
}

/**
 * Les durées proposées d'un geste pour une amitié tempo : les repères courts
 * (soirée, 24 h, week-end) plus une semaine et un mois, sans aller au-delà
 * des 30 jours permis côté serveur.
 */
export function friendshipLifetimeChoices(now: Date): FriendshipLifetimeChoice[] {
  return [
    ...lifetimeChoices(now),
    {
      id: "week",
      label: "Semaine",
      title: "Pendant une semaine",
      date: new Date(now.getTime() + 7 * DAY_MS),
    },
    {
      id: "month",
      label: "Mois",
      title: "Pendant un mois",
      date: new Date(now.getTime() + 30 * DAY_MS),
    },
  ]
}

/**
 * « demain à 06:00 », « samedi à 20:00 » : toujours une heure fixe, jamais un
 * compte à rebours qui changerait chaque minute (et serait relu sans cesse).
 */
export function formatDissolution(expiresAt: Date, now: Date) {
  return formatDayAndTime(expiresAt, now)
}

/**
 * Où en est le compte à rebours d'un groupe éphémère :
 * - `calm` : plus d'une heure ;
 * - `soon` : la dernière heure, à la seconde ;
 * - `final` : la dernière minute.
 */
export type LifetimePhase = "calm" | "soon" | "final"

export function lifetimePhase(remainingMs: number): LifetimePhase {
  if (remainingMs <= MINUTE_MS) return "final"
  if (remainingMs <= HOUR_MS) return "soon"
  return "calm"
}

/** La raison pour laquelle le groupe ne peut pas se dissoudre à cette date, ou `null`. */
export function lifetimeError(expiresAt: Date, now: Date): string | null {
  const lifetime = expiresAt.getTime() - now.getTime()
  if (Number.isNaN(lifetime)) return "Choisissez un jour et une heure"
  if (lifetime < GROUP_LIFETIME_WINDOW.minMs) return "Choisissez une fin au moins 15 minutes plus tard"
  if (lifetime > GROUP_LIFETIME_WINDOW.maxMs) return "Un groupe éphémère dure au plus 30 jours"
  return null
}

/** Proposition de départ d'une date libre : demain à la même heure, arrondie à cinq minutes. */
export function defaultCustomLifetime(now: Date) {
  return ceilToMinutes(now.getTime() + DAY_MS, 5)
}
