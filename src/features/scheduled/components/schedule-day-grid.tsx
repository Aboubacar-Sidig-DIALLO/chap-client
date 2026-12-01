"use client"

import { useId, useRef } from "react"
import { motion } from "motion/react"
import { spring, useTempoTransition } from "@animate-ui/react/utils/motion"
import { cn } from "@/lib/utils"
import { isSameDay, type ScheduleDay } from "../lib/schedule-calendar"

/** Déplacement de la sélection au clavier, en nombre de jours : une ligne vaut `columns` jours. */
function keyStep(key: string, columns: number) {
  const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }
  return steps[key]
}

interface ScheduleDayGridProps {
  days: ScheduleDay[]
  selected: Date
  onSelect: (day: Date) => void
  /** Nom accessible du groupe. */
  label: string
  /** Jours par ligne : 4 pour une semaine, 7 pour un mois (une ligne par semaine). */
  columns?: number
}

/**
 * Composant: ScheduleDayGrid
 * Rôle: choisir le jour parmi ceux de la fenêtre d'envoi — une pastille par
 * jour, la sélection glisse de l'une à l'autre. Un seul arrêt de tabulation,
 * puis les flèches (comme un groupe de boutons radio).
 */
export function ScheduleDayGrid({ days, selected, onSelect, label, columns = 4 }: ScheduleDayGridProps) {
  const highlightId = useId()
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([])
  const highlight = useTempoTransition(spring.highlight)
  const selectedIndex = days.findIndex((day) => isSameDay(day.date, selected))

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = keyStep(event.key, columns)
    if (step === undefined) return
    event.preventDefault()
    const next = Math.min(days.length - 1, Math.max(0, selectedIndex + step))
    const day = days[next]
    if (!day) return
    onSelect(day.date)
    buttonsRef.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {days.map((day, index) => {
        const isSelected = index === selectedIndex
        return (
          <button
            key={day.date.getTime()}
            ref={(element) => {
              buttonsRef.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={day.label}
            tabIndex={isSelected || (selectedIndex === -1 && index === 0) ? 0 : -1}
            onClick={() => onSelect(day.date)}
            className={cn(
              "press relative isolate flex flex-col items-center gap-0.5 py-1.5 rounded-xl outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
              isSelected ? "text-voice-foreground" : "text-foreground hover:bg-muted"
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
            <span
              className={cn(
                "text-[0.6875rem] font-medium capitalize",
                isSelected ? "text-voice-foreground/80" : "text-muted-foreground"
              )}
            >
              {day.short}
            </span>
            <span className="text-base leading-none font-semibold tabular-nums">{day.number}</span>
          </button>
        )
      })}
    </div>
  )
}
