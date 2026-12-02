"use client"

import { Calendar03Icon, Clock01Icon, Moon02Icon, SunriseIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { PopoverTitle } from "@/components/ui/popover"
import { useNow } from "@/features/social/hooks/use-now"
import { cn } from "@/lib/utils"
import { formatScheduledAt, scheduleSuggestions, type SuggestionId } from "../lib/schedule-time"
import { ScheduleCustomDisclosure } from "./schedule-custom-disclosure"

/** Le symbole de chaque créneau en un geste (envoi programmé, appel prévu). */
export const SUGGESTION_ICONS: Record<SuggestionId, IconSvgElement> = {
  "in-an-hour": Clock01Icon,
  tonight: Moon02Icon,
  "tomorrow-morning": SunriseIcon,
  "monday-morning": Calendar03Icon,
}

const ROW_CLASS =
  "press flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"

interface SchedulePickerProps {
  armedAt: Date | null
  onPick: (date: Date) => void
  onDisarm: () => void
}

/**
 * Composant: SchedulePicker
 * Rôle: le contenu du choix de l'heure d'envoi — des créneaux en un geste,
 * une date précise, et de quoi revenir à l'envoi immédiat.
 */
export function SchedulePicker({ armedAt, onPick, onDisarm }: SchedulePickerProps) {
  const now = useNow()
  const suggestions = scheduleSuggestions(new Date(now))

  return (
    <div className="flex flex-col">
      <header className="flex flex-col gap-1 px-3 pt-3 pb-2">
        <PopoverTitle className="text-sm font-semibold text-foreground">Programmer l&apos;envoi</PopoverTitle>
        <p className="text-xs text-pretty text-muted-foreground">
          Le prochain message partira tout seul à l&apos;heure choisie, même si vous n&apos;êtes plus là.
        </p>
      </header>

      <ul className="flex flex-col px-1.5 pb-1">
        {suggestions.map((suggestion) => (
          <li key={suggestion.id}>
            <button type="button" className={ROW_CLASS} onClick={() => onPick(suggestion.date)}>
              <HugeiconsIcon icon={SUGGESTION_ICONS[suggestion.id]} size={18} strokeWidth={2} aria-hidden className="shrink-0 text-voice" />
              <span className="flex-1 font-medium">{suggestion.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatScheduledAt(suggestion.date, new Date(now))}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <ScheduleCustomDisclosure rowClassName={ROW_CLASS} initial={armedAt} now={now} onPick={onPick} />

      {armedAt && (
        <footer className="border-t p-1.5">
          <button
            type="button"
            className={cn(ROW_CLASS, "justify-center text-destructive hover:bg-destructive/10")}
            onClick={onDisarm}
          >
            Envoyer tout de suite, sans programmer
          </button>
        </footer>
      )}
    </div>
  )
}
