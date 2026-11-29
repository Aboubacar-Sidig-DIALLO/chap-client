"use client"

import { useId, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowDown01Icon, Calendar04Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { blur, spring, useTempoTransition } from "@animate-ui/react/utils/motion"
import { cn } from "@/lib/utils"
import { ScheduleCustomTime } from "./schedule-custom-time"

interface ScheduleCustomDisclosureProps {
  rowClassName: string
  initial: Date | null
  now: number
  onPick: (date: Date) => void
}

/**
 * Composant: ScheduleCustomDisclosure
 * Rôle: « Choisir le jour et l'heure » — se déplie en douceur sous les
 * créneaux en un geste, pour ne pas les noyer quand ils suffisent.
 */
export function ScheduleCustomDisclosure({ rowClassName, initial, now, onPick }: ScheduleCustomDisclosureProps) {
  const panelId = useId()
  const [isOpen, setIsOpen] = useState(false)
  const height = useTempoTransition(spring.height)

  return (
    <div className="flex flex-col">
      <div className="px-1.5 pb-1.5">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen((open) => !open)}
          className={rowClassName}
        >
          <HugeiconsIcon icon={Calendar04Icon} size={18} strokeWidth={2} aria-hidden className="shrink-0 text-voice" />
          <span className="flex-1 font-medium">Choisir le jour et l&apos;heure</span>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={16}
            strokeWidth={2}
            aria-hidden
            className={cn("shrink-0 text-muted-foreground transition-transform duration-200", isOpen && "rotate-180")}
          />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={panelId}
            initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
            animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
            exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
            transition={height}
            className="overflow-clip"
          >
            <ScheduleCustomTime initial={initial} now={now} onPick={onPick} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
