"use client"

import { useId, useRef, useState } from "react"
import { motion } from "motion/react"
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { spring, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  addDays,
  addMonths,
  isDayInWindow,
  isSameDay,
  monthGrid,
  startOfMonth,
  type DateWindow,
} from "../lib/schedule-calendar"

const monthFormatter = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" })
const fullDateFormatter = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
/** Lundi en tête, comme en France. */
const WEEKDAYS = [
  { short: "L", long: "lundi" },
  { short: "M", long: "mardi" },
  { short: "M", long: "mercredi" },
  { short: "J", long: "jeudi" },
  { short: "V", long: "vendredi" },
  { short: "S", long: "samedi" },
  { short: "D", long: "dimanche" },
]

/** Déplacement au clavier : un jour, une semaine, ou un mois (pages). */
const KEY_DAYS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
const KEY_MONTHS: Record<string, number> = { PageUp: -1, PageDown: 1 }

/** Clé stable d'un jour, pour le retrouver dans la grille. */
function dayKey(day: Date) {
  return `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`
}

/** Le même jour, `delta` mois plus tard ; ramené au dernier jour d'un mois plus court (31 → 28). */
function sameDayInMonth(day: Date, delta: number) {
  const month = addMonths(day, delta)
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  return new Date(month.getFullYear(), month.getMonth(), Math.min(day.getDate(), lastDay))
}

interface MonthCalendarProps {
  selected: Date
  onSelect: (day: Date) => void
  now: Date
  /** Les jours hors de cette fenêtre sont grisés, et les mois au-delà fermés. */
  window: DateWindow
  /** Nom accessible du calendrier. */
  label: string
}

/**
 * Un vrai calendrier, mois par mois, pour choisir un jour loin à l'avance :
 * les jours de la semaine en tête, aujourd'hui marqué d'un point, la
 * sélection qui glisse d'un jour à l'autre. Un seul arrêt de tabulation,
 * puis les flèches (jour, semaine) et Page préc./suiv. (mois).
 */
export function MonthCalendar({ selected, onSelect, now, window, label }: MonthCalendarProps) {
  const titleId = useId()
  const highlightId = useId()
  const gridRef = useRef<HTMLDivElement>(null)
  const highlight = useTempoTransition(spring.highlight)
  const firstMonth = startOfMonth(now)
  const lastMonth = startOfMonth(new Date(now.getTime() + window.maxMs))

  // Le mois affiché suit le jour choisi quand celui-ci change de mois (clavier, ajustement).
  const [month, setMonth] = useState(() => startOfMonth(selected))
  const [selectedMonth, setSelectedMonth] = useState(() => startOfMonth(selected).getTime())
  if (startOfMonth(selected).getTime() !== selectedMonth) {
    setSelectedMonth(startOfMonth(selected).getTime())
    setMonth(startOfMonth(selected))
  }

  const cells = monthGrid(month)
  const isSelectable = (day: Date) => isDayInWindow(day, now, window)
  // L'arrêt de tabulation : le jour choisi s'il est affiché, sinon le premier possible.
  const focusDay =
    cells.find((day) => day && isSameDay(day, selected)) ?? cells.find((day) => day && isSelectable(day)) ?? null

  function choose(day: Date) {
    onSelect(day)
    // Une fois rendu, le focus suit le jour choisi.
    requestAnimationFrame(() => {
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${dayKey(day)}"]`)?.focus()
    })
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const days = KEY_DAYS[event.key]
    const months = KEY_MONTHS[event.key]
    if (days === undefined && months === undefined) return
    event.preventDefault()
    const base = focusDay ?? selected
    const target = days !== undefined ? addDays(base, days) : sameDayInMonth(base, months)
    if (isSelectable(target)) choose(target)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Mois précédent"
          disabled={month <= firstMonth}
          onClick={() => setMonth(addMonths(month, -1))}
          className="size-8 text-muted-foreground"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={2} />
        </Button>
        <p id={titleId} aria-live="polite" className="text-sm font-semibold first-letter:uppercase">
          {monthFormatter.format(month)}
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Mois suivant"
          disabled={month >= lastMonth}
          onClick={() => setMonth(addMonths(month, 1))}
          className="size-8 text-muted-foreground"
        >
          <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} />
        </Button>
      </div>

      <div aria-hidden className="grid grid-cols-7 text-center text-[0.6875rem] font-medium text-muted-foreground">
        {WEEKDAYS.map((weekday) => (
          <abbr key={weekday.long} title={weekday.long} className="no-underline">
            {weekday.short}
          </abbr>
        ))}
      </div>

      <div
        ref={gridRef}
        role="radiogroup"
        aria-label={label}
        aria-describedby={titleId}
        onKeyDown={handleKeyDown}
        className="grid grid-cols-7 gap-1"
      >
        {cells.map((day, index) => {
          if (!day) return <span key={`empty-${index}`} aria-hidden />
          const isSelected = isSameDay(day, selected)
          const isToday = isSameDay(day, now)
          const isDisabled = !isSelectable(day)
          return (
            <button
              key={dayKey(day)}
              type="button"
              role="radio"
              data-day={dayKey(day)}
              aria-checked={isSelected}
              aria-label={`${isToday ? "aujourd'hui, " : ""}${fullDateFormatter.format(day)}`}
              disabled={isDisabled}
              tabIndex={focusDay && isSameDay(day, focusDay) ? 0 : -1}
              onClick={() => choose(day)}
              className={cn(
                "press relative isolate grid aspect-square place-items-center rounded-xl text-sm tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-30",
                isSelected ? "font-semibold text-voice-foreground" : "hover:bg-muted",
                isToday && !isSelected && "font-semibold text-voice"
              )}
            >
              {isSelected && (
                <motion.span
                  layoutId={highlightId}
                  transition={highlight}
                  aria-hidden
                  className="absolute inset-0 -z-10 rounded-xl bg-voice shadow-sm shadow-voice/30"
                />
              )}
              {day.getDate()}
              {/* Aujourd'hui : un point sous le chiffre. */}
              {isToday && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full",
                    isSelected ? "bg-voice-foreground" : "bg-voice"
                  )}
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
