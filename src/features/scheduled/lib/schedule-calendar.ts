import { MAX_SCHEDULE_DELAY_MS, MIN_SCHEDULE_DELAY_MS, ceilToMinutes } from "./schedule-time"

const DAY_MS = 24 * 60 * 60 * 1000
const DEFAULT_DELAY_MS = 2 * 60 * 60 * 1000

/** Pas des minutes dans le choix de l'heure. */
export const MINUTE_STEP = 1
/** La proposition de départ tombe sur une heure ronde (14:35 plutôt que 14:33). */
const DEFAULT_ROUNDING_MINUTES = 5

/** La plage où l'on peut choisir une date : au plus tôt et au plus tard après maintenant. */
export interface DateWindow {
  minMs: number
  maxMs: number
}

/** La fenêtre d'envoi des messages programmés (1 minute à 7 jours). */
export const SCHEDULE_WINDOW: DateWindow = { minMs: MIN_SCHEDULE_DELAY_MS, maxMs: MAX_SCHEDULE_DELAY_MS }

export interface ScheduleDay {
  /** Minuit (heure locale) de ce jour. */
  date: Date
  /** « auj. », « dem. », puis « lun. », « mar. »… */
  short: string
  /** Le quantième : « 29 ». */
  number: string
  /** Pour les lecteurs d'écran : « aujourd'hui, dimanche 29 novembre ». */
  label: string
}

const weekdayShort = new Intl.DateTimeFormat("fr-FR", { weekday: "short" })
const fullDate = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" })

/**
 * Les jours où l'on peut choisir, d'aujourd'hui au dernier jour touché par la
 * fenêtre (7 jours : 8 jours de calendrier).
 */
export function scheduleDays(now: Date, window: DateWindow = SCHEDULE_WINDOW): ScheduleDay[] {
  const dayCount = Math.ceil(window.maxMs / DAY_MS) + 1
  return Array.from({ length: dayCount }, (_, offset) => {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() + offset)
    const relative = offset === 0 ? "aujourd'hui" : offset === 1 ? "demain" : null
    return {
      date,
      short: relative ? relative.slice(0, 3) + "." : weekdayShort.format(date),
      number: String(date.getDate()),
      label: relative ? `${relative}, ${fullDate.format(date)}` : fullDate.format(date),
    }
  })
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** `value` déplacé au jour `day`, à la même heure. */
export function withDay(value: Date, day: Date): Date {
  const date = new Date(value)
  date.setFullYear(day.getFullYear(), day.getMonth(), day.getDate())
  return date
}

/** `value` décalé de `minutes` (négatif : plus tôt) ; passé minuit, on change de jour. */
export function addMinutes(value: Date, minutes: number): Date {
  return new Date(value.getTime() + minutes * 60 * 1000)
}

/** Proposition de départ : dans deux heures, arrondie à cinq minutes. */
export function defaultScheduleTime(now: Date): Date {
  return ceilToMinutes(now.getTime() + DEFAULT_DELAY_MS, DEFAULT_ROUNDING_MINUTES)
}

/**
 * `value` ramené dans la fenêtre, au pas des minutes : choisir
 * « aujourd'hui » quand l'heure est déjà passée propose le premier créneau
 * possible, choisir le dernier jour au-delà de la limite propose le dernier.
 */
export function clampToWindow(value: Date, now: Date, window: DateWindow = SCHEDULE_WINDOW): Date {
  const earliest = ceilToMinutes(now.getTime() + window.minMs, MINUTE_STEP)
  const stepMs = MINUTE_STEP * 60 * 1000
  const latest = new Date(Math.floor((now.getTime() + window.maxMs) / stepMs) * stepMs)
  if (value < earliest) return earliest
  if (value > latest) return latest
  return value
}

/** Le premier jour du mois de `date`, à minuit (heure locale). */
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

/** Le premier jour du mois, `delta` mois plus tard (négatif : plus tôt). */
export function addMonths(month: Date, delta: number): Date {
  return new Date(month.getFullYear(), month.getMonth() + delta, 1)
}

/** `value` décalé de `days` jours, à la même heure. */
export function addDays(value: Date, days: number): Date {
  const date = new Date(value)
  date.setDate(date.getDate() + days)
  return date
}

/**
 * Les cases d'un mois pour un calendrier qui commence le lundi : `null` pour
 * les cases vides avant le 1er, puis chaque jour à minuit.
 */
export function monthGrid(month: Date): (Date | null)[] {
  const year = month.getFullYear()
  const index = month.getMonth()
  const leading = (new Date(year, index, 1).getDay() + 6) % 7
  const dayCount = new Date(year, index + 1, 0).getDate()
  return [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: dayCount }, (_, day) => new Date(year, index, day + 1)),
  ]
}

/** Il reste ce jour-là au moins un instant dans la fenêtre : on peut le choisir. */
export function isDayInWindow(day: Date, now: Date, window: DateWindow): boolean {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate())
  const end = addDays(start, 1)
  return end.getTime() > now.getTime() + window.minMs && start.getTime() <= now.getTime() + window.maxMs
}
