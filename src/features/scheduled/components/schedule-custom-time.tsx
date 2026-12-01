"use client"

import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { defaultScheduleTime } from "../lib/schedule-calendar"
import { formatScheduledAt, scheduleError } from "../lib/schedule-time"
import { DateTimeFields } from "./date-time-fields"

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
      <DateTimeFields
        value={draft}
        onChange={setDraft}
        now={new Date(now)}
        dayLabel="Jour d'envoi"
        timeLabel="Heure d'envoi"
        describedBy={summaryId}
      />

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
