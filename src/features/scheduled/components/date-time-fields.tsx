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
import { ScheduleDayGrid } from "./schedule-day-grid"
import { TimeSpinner } from "./time-spinner"

interface DateTimeFieldsProps {
  value: Date
  onChange: (date: Date) => void
  now: Date
  /** Les dates permises (par défaut, la fenêtre d'envoi des messages programmés). */
  window?: DateWindow
  /** Jours par ligne de la grille : 4 pour une semaine, 7 pour un mois. */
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
 * créneau possible). Partagé par l'envoi programmé et les groupes éphémères.
 */
export function DateTimeFields({
  value,
  onChange,
  now,
  window = SCHEDULE_WINDOW,
  columns,
  dayLabel,
  timeLabel,
  describedBy,
}: DateTimeFieldsProps) {
  return (
    <>
      <ScheduleDayGrid
        days={scheduleDays(now, window)}
        selected={value}
        onSelect={(day) => onChange(clampToWindow(withDay(value, day), now, window))}
        label={dayLabel}
        columns={columns}
      />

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
