"use client"

import { useId } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Reveal } from "@/components/motion/reveal"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { useQuietMode } from "../hooks/use-quiet-mode"
import { QUIET_ICON } from "../lib/quiet-icon"
import { quietStore } from "../lib/quiet-store"
import { describeUntil, deviceTimeZone, formatMinute, nextMorning, parseMinute } from "../lib/rules"
import type { QuietSchedule } from "../types"

/** Réglages « Heures calmes », sur la page de profil : ne pas déranger maintenant, et chaque jour. */
export function QuietModeSettings() {
  const quiet = useQuietMode()
  const { state, reason, now } = quiet

  if (!state) {
    return (
      <div className="flex min-h-24 items-center justify-center rounded-3xl border bg-card p-4 text-sm text-muted-foreground">
        {quiet.status === "error" ? quiet.error : <Spinner size={18} />}
      </div>
    )
  }

  const isManualOn = reason?.kind === "manual"

  return (
    <div className="flex flex-col gap-2.5">
      <SettingCard
        title="Ne pas déranger"
        description={
          isManualOn && reason
            ? `Activé ${describeUntil(reason, now)}.`
            : "Pour un moment de calme, tout de suite."
        }
        checked={isManualOn}
        // Activé ici : jusqu'au matin, la durée la plus courante (le menu de l'accueil en propose d'autres).
        onCheckedChange={(on) => void quietStore.setManual(on, on ? nextMorning(now) : null)}
      />

      <SettingCard
        title="Heures calmes chaque jour"
        description={
          state.schedule.enabled
            ? `De ${formatMinute(state.schedule.startMinute)} à ${formatMinute(state.schedule.endMinute)}, chaque jour.`
            : "Par exemple la nuit : le calme revient tout seul, chaque jour."
        }
        checked={state.schedule.enabled}
        onCheckedChange={(enabled) => void saveSchedule(state.schedule, { enabled })}
      >
        <Reveal show={state.schedule.enabled}>
          <ScheduleFields schedule={state.schedule} />
        </Reveal>
      </SettingCard>

      {quiet.error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {quiet.error}
        </p>
      )}
    </div>
  )
}

/** Enregistre l'horaire, dans le fuseau de cet appareil (celui où l'on vit ses journées). */
function saveSchedule(current: QuietSchedule, patch: Partial<QuietSchedule>) {
  return quietStore.setSchedule({ ...current, ...patch, timeZone: deviceTimeZone() })
}

interface SettingCardProps {
  title: string
  description: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  children?: React.ReactNode
}

function SettingCard({ title, description, checked, onCheckedChange, children }: SettingCardProps) {
  const labelId = useId()
  const descriptionId = useId()

  return (
    <div className={cn("rounded-3xl border bg-card p-3.5 transition-colors sm:p-4", checked && "border-voice/30 bg-voice/5")}>
      <div className="flex items-start gap-3.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <p id={labelId} className="flex items-center gap-1.5 text-sm font-medium">
            {checked && <HugeiconsIcon icon={QUIET_ICON} size={14} strokeWidth={2} aria-hidden className="text-voice" />}
            {title}
          </p>
          <p id={descriptionId} className="text-sm text-pretty text-muted-foreground">
            {description}
          </p>
        </div>
        <Switch
          checked={checked}
          onCheckedChange={onCheckedChange}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
        />
      </div>
      {children}
    </div>
  )
}

/** De… à… : deux heures, enregistrées dès qu'elles sont complètes. */
function ScheduleFields({ schedule }: { schedule: QuietSchedule }) {
  const fields = [
    { key: "startMinute", label: "De", value: schedule.startMinute },
    { key: "endMinute", label: "À", value: schedule.endMinute },
  ] as const

  return (
    <div className="flex flex-col gap-2 pt-4">
      <div className="grid grid-cols-2 gap-3">
        {fields.map(({ key, label, value }) => (
          <label key={key} className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
            {label}
            <input
              type="time"
              step={300}
              // Remonté quand l'heure enregistrée change (ici ou sur un autre appareil).
              key={value}
              defaultValue={formatMinute(value)}
              onChange={(event) => {
                const minute = parseMinute(event.target.value)
                if (minute !== null && minute !== value) void saveSchedule(schedule, { [key]: minute })
              }}
              className="h-11 rounded-2xl border bg-background px-3 text-base text-foreground tabular-nums outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </label>
        ))}
      </div>
      {schedule.startMinute === schedule.endMinute && (
        <p role="status" className="text-xs text-amber-600 dark:text-amber-400">
          Choisissez deux heures différentes.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Heure de cet appareil ({schedule.timeZone.replace(/_/g, " ")}).
      </p>
    </div>
  )
}
