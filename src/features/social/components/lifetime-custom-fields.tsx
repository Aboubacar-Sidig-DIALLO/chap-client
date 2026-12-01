"use client"

import { useId } from "react"
import { DateTimeFields } from "@/features/scheduled/components/date-time-fields"
import { formatDissolution, GROUP_LIFETIME_WINDOW, lifetimeError } from "../lib/group-lifetime"
import { LifetimeNotice } from "./lifetime-notice"

interface LifetimeCustomFieldsProps {
  value: Date
  onChange: (date: Date) => void
  now: Date
}

/**
 * La fin du groupe, au jour et à la minute près : un mois de jours (une
 * ligne par semaine), l'heure à la molette, et la date choisie en clair —
 * ou ce qui ne va pas — avant de valider.
 */
export function LifetimeCustomFields({ value, onChange, now }: LifetimeCustomFieldsProps) {
  const summaryId = useId()
  const problem = lifetimeError(value, now)

  return (
    <div className="flex flex-col gap-3">
      <DateTimeFields
        value={value}
        onChange={onChange}
        now={now}
        window={GROUP_LIFETIME_WINDOW}
        columns={7}
        dayLabel="Jour de fin du groupe"
        timeLabel="Heure de fin du groupe"
        describedBy={summaryId}
      />
      <LifetimeNotice id={summaryId} tone={problem ? "problem" : "ephemeral"}>
        {problem ?? `Il se dissoudra ${formatDissolution(value, now)}, avec sa conversation et ses messages.`}
      </LifetimeNotice>
    </div>
  )
}
