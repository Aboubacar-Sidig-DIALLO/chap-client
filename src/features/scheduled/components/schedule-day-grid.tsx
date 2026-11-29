"use client"

import { useId, useRef } from "react"
import { motion } from "motion/react"
import { spring, useTempoTransition } from "@animate-ui/react/utils/motion"
import { cn } from "@/lib/utils"
import { isSameDay, type ScheduleDay } from "../lib/schedule-calendar"

const COLUMNS = 4
/** Déplacement de la sélection au clavier, en nombre de jours. */
const KEY_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }

interface ScheduleDayGridProps {
  days: ScheduleDay[]
  selected: Date
  onSelect: (day: Date) => void
  /** Nom accessible du groupe. */
  label: string
}

/**
 * Composant: ScheduleDayGrid
 * Rôle: choisir le jour parmi ceux de la fenêtre d'envoi — une pastille par
 * jour, la sélection glisse de l'une à l'autre. Un seul arrêt de tabulation,
 * puis les flèches (comme un groupe de boutons radio).
 */
export function ScheduleDayGrid({ days, selected, onSelect, label }: ScheduleDayGridProps) {
  const highlightId = useId()
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([])
  const highlight = useTempoTransition(spring.highlight)
  const selectedIndex = days.findIndex((day) => isSameDay(day.date, selected))

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = KEY_STEPS[event.key]
    if (step === undefined) return
    event.preventDefault()
    const next = Math.min(days.length - 1, Math.max(0, selectedIndex + step))
    const day = days[next]
    if (!day) return
    onSelect(day.date)
    buttonsRef.current[next]?.focus()
  }

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={handleKeyDown} className="grid grid-cols-4 gap-1.5">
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
