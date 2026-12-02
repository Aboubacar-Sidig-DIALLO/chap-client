"use client"

import {
  MINUTE_STEP,
  SCHEDULE_WINDOW,
  addMinutes,
  clampToWindow,
  scheduleDays,
  withDay,
  type DateWindow,
} from "../lib/schedule-calendar"
import { MonthCalendar } from "./month-calendar"
import { ScheduleDayGrid } from "./schedule-day-grid"
import { TimeSpinner } from "./time-spinner"

interface DateTimeFieldsProps {
  value: Date
  onChange: (date: Date) => void
  now: Date
  /** Les dates permises (par défaut, la fenêtre d'envoi des messages programmés). */
  window?: DateWindow
  /**
   * Le choix du jour : une grille de pastilles (`days`, quelques jours ou
   * semaines) ou un vrai calendrier, mois par mois (`month`, loin à l'avance).
   */
  dayPicker?: "days" | "month"
  /** Grille de pastilles : jours par ligne, 4 pour une semaine, 7 pour un mois. */
  columns?: number
  /** Noms accessibles du choix du jour et de celui de l'heure. */
  dayLabel: string
  timeLabel: string
  /** Le résumé qui dit en clair la date choisie. */
  describedBy?: string
}

/**
 * Choisir un jour de la fenêtre, puis l'heure à la molette. Choisir un jour
 * ramène l'heure dans la fenêtre (aujourd'hui, déjà passée : le premier
 * créneau possible). Partagé par l'envoi programmé, les groupes éphémères
 * et les appels prévus.
 */
export function DateTimeFields({
  value,
  onChange,
  now,
  window = SCHEDULE_WINDOW,
  dayPicker = "days",
  columns,
  dayLabel,
  timeLabel,
  describedBy,
}: DateTimeFieldsProps) {
  // Choisir un jour garde l'heure, ramenée dans la fenêtre si besoin.
  const selectDay = (day: Date) => onChange(clampToWindow(withDay(value, day), now, window))

  return (
    <>
      {dayPicker === "month" ? (
        <MonthCalendar selected={value} onSelect={selectDay} now={now} window={window} label={dayLabel} />
      ) : (
        <ScheduleDayGrid
          days={scheduleDays(now, window)}
          selected={value}
          onSelect={selectDay}
          label={dayLabel}
          columns={columns}
        />
      )}

      <fieldset
        aria-describedby={describedBy}
        className="flex items-center justify-center gap-1 rounded-2xl bg-muted/50 py-1"
      >
        <legend className="sr-only">{timeLabel}</legend>
        <TimeSpinner label="Heure" value={value.getHours()} max={23} onStep={(by) => onChange(addMinutes(value, by * 60))} />
        <span aria-hidden className="pb-0.5 text-2xl font-semibold text-muted-foreground">
          :
        </span>
        <TimeSpinner
          label="Minutes"
          value={value.getMinutes()}
          max={60 - MINUTE_STEP}
          onStep={(by) => onChange(addMinutes(value, by * MINUTE_STEP))}
        />
      </fieldset>
    </>
  )
}
