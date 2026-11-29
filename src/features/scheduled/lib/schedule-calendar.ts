import { MAX_SCHEDULE_DELAY_MS, MIN_SCHEDULE_DELAY_MS, ceilToMinutes } from "./schedule-time"

const DAY_MS = 24 * 60 * 60 * 1000
/** Aujourd'hui, puis chaque jour touché par la fenêtre d'envoi (7 jours : 8 jours de calendrier). */
const DAY_COUNT = Math.ceil(MAX_SCHEDULE_DELAY_MS / DAY_MS) + 1
const DEFAULT_DELAY_MS = 2 * 60 * 60 * 1000

/** Pas des minutes dans le choix de l'heure. */
export const MINUTE_STEP = 1
/** La proposition de départ tombe sur une heure ronde (14:35 plutôt que 14:33). */
const DEFAULT_ROUNDING_MINUTES = 5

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

/** Les jours où l'on peut programmer, d'aujourd'hui au dernier jour de la fenêtre. */
export function scheduleDays(now: Date): ScheduleDay[] {
  return Array.from({ length: DAY_COUNT }, (_, offset) => {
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
 * `value` ramené dans la fenêtre d'envoi, au pas des minutes : choisir
 * « aujourd'hui » quand l'heure est déjà passée propose le premier créneau
 * possible, choisir le dernier jour au-delà de la limite propose le dernier.
 */
export function clampToWindow(value: Date, now: Date): Date {
  const earliest = ceilToMinutes(now.getTime() + MIN_SCHEDULE_DELAY_MS, MINUTE_STEP)
  const stepMs = MINUTE_STEP * 60 * 1000
  const latest = new Date(Math.floor((now.getTime() + MAX_SCHEDULE_DELAY_MS) / stepMs) * stepMs)
  if (value < earliest) return earliest
  if (value > latest) return latest
  return value
}
