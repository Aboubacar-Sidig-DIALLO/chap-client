"use client"

import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  MINUTE_STEP,
  addMinutes,
  clampToWindow,
  defaultScheduleTime,
  scheduleDays,
  withDay,
} from "../lib/schedule-calendar"
import { formatScheduledAt, scheduleError } from "../lib/schedule-time"
import { ScheduleDayGrid } from "./schedule-day-grid"
import { TimeSpinner } from "./time-spinner"

interface ScheduleCustomTimeProps {
  /** L'heure déjà choisie, sinon une proposition dans deux heures. */
  initial: Date | null
  now: number
  onPick: (date: Date) => void
}

/**
 * Composant: ScheduleCustomTime
 * Rôle: choisir un jour de la fenêtre d'envoi puis l'heure à la molette ; le
 * départ prévu se lit en clair (« Partira demain à 14:30 ») avant de valider.
 */
export function ScheduleCustomTime({ initial, now, onPick }: ScheduleCustomTimeProps) {
  const summaryId = useId()
  const [draft, setDraft] = useState(() => initial ?? defaultScheduleTime(new Date(now)))

  const problem = scheduleError(draft, new Date(now))
  const summary = problem ?? `Partira ${formatScheduledAt(draft, new Date(now))}`

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Rendu dans un portail, mais toujours dans l'arbre React du compositeur : son envoi ne doit pas partir.
    event.stopPropagation()
    // L'heure a pu passer depuis l'ouverture du panneau.
    if (scheduleError(draft, new Date())) return
    onPick(draft)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 px-3 pt-1 pb-3" noValidate>
      <ScheduleDayGrid
        days={scheduleDays(new Date(now))}
        selected={draft}
        onSelect={(day) => setDraft(clampToWindow(withDay(draft, day), new Date(now)))}
        label="Jour d'envoi"
      />

      <fieldset aria-describedby={summaryId} className="flex items-center justify-center gap-1 rounded-2xl bg-muted/50 py-1">
        <legend className="sr-only">Heure d&apos;envoi</legend>
        <TimeSpinner
          label="Heure"
          value={draft.getHours()}
          max={23}
          onStep={(by) => setDraft(addMinutes(draft, by * 60))}
        />
        <span aria-hidden className="pb-0.5 text-2xl font-semibold text-muted-foreground">
          :
        </span>
        <TimeSpinner
          label="Minutes"
          value={draft.getMinutes()}
          max={60 - MINUTE_STEP}
          onStep={(by) => setDraft(addMinutes(draft, by * MINUTE_STEP))}
        />
      </fieldset>

      <div className="flex items-center justify-between gap-3">
        <p
          id={summaryId}
          aria-live="polite"
          className={cn("text-xs text-pretty", problem ? "text-destructive" : "text-muted-foreground")}
        >
          {summary}
        </p>
        <Button type="submit" size="sm" disabled={problem !== null} className="shrink-0">
          Programmer
        </Button>
      </div>
    </form>
  )
}
