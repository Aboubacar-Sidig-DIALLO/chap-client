"use client"

import { AnimateIcon } from "@animate-ui/react/icons"
import { Clock01 } from "@/components/animate-ui/icons/hugeicons/clock-01"
import { buttonVariants } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { SchedulePicker } from "./schedule-picker"
import { useSchedule } from "./schedule-provider"

interface ScheduleButtonProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Reçoit le focus à la fermeture (le champ de saisie) ; à défaut, le bouton lui-même. */
  finalFocus?: React.RefObject<HTMLElement | null>
  disabled?: boolean
  className?: string
}

/**
 * Composant: ScheduleButton
 * Rôle: programmer le prochain envoi. Une heure choisie, l'horloge prend la
 * couleur de la voix (comme le mode calme) jusqu'à l'envoi ou l'abandon.
 */
export function ScheduleButton({ open, onOpenChange, finalFocus, disabled, className }: ScheduleButtonProps) {
  const { armedAt, arm, disarm } = useSchedule()
  const isArmed = armedAt !== null

  function handlePick(date: Date) {
    arm(date)
    onOpenChange(false)
  }

  function handleDisarm() {
    disarm()
    onOpenChange(false)
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <AnimateIcon animateOnHover animateOnTap asChild>
        <PopoverTrigger
          type="button"
          disabled={disabled}
          aria-label={isArmed ? "Envoi programmé — changer l'heure" : "Programmer l'envoi"}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "text-muted-foreground data-popup-open:bg-muted data-popup-open:text-foreground",
            isArmed && "bg-voice/12 text-voice hover:bg-voice/20 hover:text-voice data-popup-open:bg-voice/20 data-popup-open:text-voice",
            className
          )}
        >
          <Clock01 size={18} />
        </PopoverTrigger>
      </AnimateIcon>

      <PopoverContent side="top" align="end" finalFocus={finalFocus} className="max-h-(--available-height) w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain p-0">
        <SchedulePicker armedAt={armedAt} onPick={handlePick} onDisarm={handleDisarm} />
      </PopoverContent>
    </Popover>
  )
}
