const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

/** Fenêtre d'envoi — à garder synchronisée avec le serveur (`src/scheduled/scheduled.constants.ts`). */
export const MIN_SCHEDULE_DELAY_MS = MINUTE_MS
export const MAX_SCHEDULE_DELAY_MS = 7 * DAY_MS

export type SuggestionId = "in-an-hour" | "tonight" | "tomorrow-morning" | "monday-morning"

export interface ScheduleSuggestion {
  id: SuggestionId
  label: string
  date: Date
}

const timeFormatter = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" })
const weekdayFormatter = new Intl.DateTimeFormat("fr-FR", { weekday: "long" })
const dayFormatter = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" })
/** L'année en plus, pour une date qui n'est pas de l'année en cours. */
const dayWithYearFormatter = new Intl.DateTimeFormat("fr-FR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
})

/** `days` jours après `now`, à `hours` h pile (heure locale). */
function dayAt(now: Date, days: number, hours: number) {
  const date = new Date(now)
  date.setDate(date.getDate() + days)
  date.setHours(hours, 0, 0, 0)
  return date
}

/** Écart en jours de calendrier (0 : aujourd'hui, 1 : demain…). */
function calendarDaysBetween(from: Date, to: Date) {
  return Math.round((dayAt(to, 0, 0).getTime() - dayAt(from, 0, 0).getTime()) / DAY_MS)
}

/** L'instant `ms`, arrondi au multiple de `step` minutes suivant (09:41 → 09:45 au pas de 5). */
export function ceilToMinutes(ms: number, step: number): Date {
  const stepMs = step * MINUTE_MS
  return new Date(Math.ceil(ms / stepMs) * stepMs)
}

/** Les créneaux qu'on choisit d'un geste ; ceux déjà passés ou trop proches n'y sont pas. */
export function scheduleSuggestions(now: Date): ScheduleSuggestion[] {
  const inAnHour = ceilToMinutes(now.getTime() + HOUR_MS, 5)
  const tonight = dayAt(now, 0, 20)
  const suggestions: ScheduleSuggestion[] = [{ id: "in-an-hour", label: "Dans 1 heure", date: inAnHour }]

  if (tonight.getTime() - now.getTime() > HOUR_MS) {
    suggestions.push({ id: "tonight", label: "Ce soir", date: tonight })
  }
  suggestions.push({ id: "tomorrow-morning", label: "Demain matin", date: dayAt(now, 1, 9) })
  // Vendredi et samedi : « lundi matin » n'est pas « demain ».
  const day = now.getDay()
  if (day === 5 || day === 6) {
    suggestions.push({ id: "monday-morning", label: "Lundi matin", date: dayAt(now, 8 - day, 9) })
  }
  return suggestions
}

/** La raison pour laquelle cette heure ne convient pas, ou `null`. */
export function scheduleError(date: Date, now: Date): string | null {
  const delay = date.getTime() - now.getTime()
  if (Number.isNaN(delay)) return "Choisissez une date et une heure"
  if (delay < MIN_SCHEDULE_DELAY_MS) return "Choisissez une heure au moins une minute plus tard"
  if (delay > MAX_SCHEDULE_DELAY_MS) return "Choisissez une heure dans les 7 prochains jours"
  return null
}

/** « dans 12 min », « aujourd'hui à 20:00 », « demain à 09:00 », « samedi à 09:00 »… */
export function formatScheduledAt(date: Date, now: Date): string {
  const delay = date.getTime() - now.getTime()
  if (delay < HOUR_MS) return `dans ${Math.max(1, Math.round(delay / MINUTE_MS))} min`
  return formatDayAndTime(date, now)
}

/**
 * Toujours une heure fixe : « aujourd'hui à 20:00 », « demain à 09:00 »,
 * « samedi à 09:00 », puis « mar. 15 déc. à 20:00 » (et l'année, si ce n'est
 * pas celle en cours).
 */
export function formatDayAndTime(date: Date, now: Date): string {
  const time = timeFormatter.format(date)
  const days = calendarDaysBetween(now, date)
  if (days === 0) return `aujourd'hui à ${time}`
  if (days === 1) return `demain à ${time}`
  if (days < 6) return `${weekdayFormatter.format(date)} à ${time}`
  const formatter = date.getFullYear() === now.getFullYear() ? dayFormatter : dayWithYearFormatter
  return `${formatter.format(date)} à ${time}`
}