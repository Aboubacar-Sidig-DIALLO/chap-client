"use client"

import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Reveal } from "@/components/motion/reveal"
import { formatDissolution, type LifetimeChoice, type LifetimeChoiceId } from "../lib/group-lifetime"
import { LifetimeCustomFields } from "./lifetime-custom-fields"
import { LIFETIME_ICONS } from "./lifetime-icons"
import { LifetimeNotice } from "./lifetime-notice"

/** `null` : le groupe dure ; `"custom"` : jusqu'à la date choisie au calendrier. */
export type LifetimeValue = LifetimeChoiceId | "custom" | null

interface LifetimePickerProps {
  choices: LifetimeChoice[]
  value: LifetimeValue
  onChange: (value: LifetimeValue) => void
  /** La date libre, quand `value` vaut `"custom"`. */
  customDate: Date
  onCustomDateChange: (date: Date) => void
  now: Date
}

interface LifetimeOption {
  value: LifetimeValue
  icon: IconSvgElement
  label: string
  /** Sous le nom : la date de fin, ou ce que fait l'option. */
  hint: string
}

/**
 * Combien de temps vit le groupe, en tuiles : toujours, la soirée, une
 * journée, le week-end, ou au calendrier. Chaque tuile dit sa date de fin,
 * pour comparer d'un coup d'œil. De vrais boutons radio dessous : flèches du
 * clavier et lecteurs d'écran fonctionnent d'office.
 */
export function LifetimePicker({
  choices,
  value,
  onChange,
  customDate,
  onCustomDateChange,
  now,
}: LifetimePickerProps) {
  const chosen = choices.find((choice) => choice.id === value)
  const isCustom = value === "custom"
  const options: LifetimeOption[] = [
    { value: null, icon: LIFETIME_ICONS.forever, label: "Toujours", hint: "Sans date de fin" },
    ...choices.map((choice) => ({
      value: choice.id,
      icon: LIFETIME_ICONS[choice.id],
      label: choice.label,
      hint: formatDissolution(choice.date, now),
    })),
    {
      value: "custom",
      icon: LIFETIME_ICONS.custom,
      label: "Personnaliser",
      hint: isCustom ? formatDissolution(customDate, now) : "Jour et heure",
    },
  ]

  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2 px-1 text-sm font-medium">Durée du groupe</legend>
      {/* Deux colonnes ; seule sur sa ligne, la dernière tuile prend toute la largeur. */}
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <LifetimeTile
            key={option.value ?? "forever"}
            option={option}
            checked={value === option.value}
            onSelect={() => onChange(option.value)}
          />
        ))}
      </div>

      {/* Au calendrier : jusqu'à 30 jours, au jour et à la minute près. */}
      <Reveal show={isCustom} gap={10}>
        <div className="rounded-2xl border bg-card p-3">
          <LifetimeCustomFields value={customDate} onChange={onCustomDateChange} now={now} />
        </div>
      </Reveal>
      {!isCustom &&
        (chosen ? (
          <LifetimeNotice tone="ephemeral">
            Il se dissoudra {formatDissolution(chosen.date, now)}, avec sa conversation et ses messages.
          </LifetimeNotice>
        ) : (
          <LifetimeNotice tone="neutral">Le groupe dure tant que vous le gardez.</LifetimeNotice>
        ))}
    </fieldset>
  )
}

function LifetimeTile({
  option,
  checked,
  onSelect,
}: {
  option: LifetimeOption
  checked: boolean
  onSelect: () => void
}) {
  return (
    <label className="group press flex min-w-0 cursor-pointer items-center gap-2.5 rounded-2xl border p-2.5 transition-colors select-none [--press-scale:0.98] hover:bg-muted/50 has-checked:border-voice/50 has-checked:bg-voice/8 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 odd:last:col-span-2">
      <input type="radio" name="group-lifetime" className="sr-only" checked={checked} onChange={onSelect} />
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground/70 transition-colors group-has-checked:bg-voice group-has-checked:text-voice-foreground"
      >
        <HugeiconsIcon icon={option.icon} size={18} strokeWidth={2} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{option.label}</span>
        <span className="block truncate text-xs text-muted-foreground tabular-nums group-has-checked:text-voice">
          {option.hint}
        </span>
      </span>
    </label>
  )
}
