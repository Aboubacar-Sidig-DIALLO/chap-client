"use client"

import { useState } from "react"
import { FlashIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { cn } from "@/lib/utils"
import {
  DEFAULT_FLASH_CALL_MINUTES,
  FLASH_CALL_DURATIONS,
  type FlashCallDuration,
  formatFlashDuration,
} from "../lib/flash-call"
import { useCall } from "./call-provider"

interface FlashCallButtonProps {
  disabled?: boolean
  /** Appeler vous est interdit dans ce groupe : le bouton s'efface (l'appel ordinaire dit pourquoi). */
  restriction?: string | null
}

/**
 * Appel éclair, depuis l'en-tête : on choisit sa durée, puis on appelle.
 * L'appel se terminera tout seul à l'heure dite — moins engageant qu'un appel,
 * on ose plus facilement. Absent pendant un appel, et en mode simplifié (un
 * seul geste pour appeler).
 */
export function FlashCallButton({ disabled, restriction = null }: FlashCallButtonProps) {
  const { call, isDirect, title, isInCall, startFlashCall } = useCall()
  const isSimple = useSimpleMode()
  const [isOpen, setIsOpen] = useState(false)
  const [minutes, setMinutes] = useState<FlashCallDuration>(DEFAULT_FLASH_CALL_MINUTES)

  if (isSimple || restriction || isInCall || call.participants.length > 0) return null

  const target = isDirect ? title : "le groupe"

  function start() {
    setIsOpen(false)
    startFlashCall(minutes)
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        disabled={disabled}
        aria-label={`Appel éclair avec ${target}`}
        title="Appel éclair : un point rapide, qui se termine tout seul"
        className="grid size-10 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-popup-open:bg-muted data-popup-open:text-voice sm:size-9"
      >
        <HugeiconsIcon icon={FlashIcon} size={20} strokeWidth={1.8} />
      </PopoverTrigger>

      <PopoverContent align="end" className="w-76 rounded-2xl p-3.5 shadow-lg">
        <div className="flex flex-col gap-3.5">
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-full bg-voice/12 text-voice"
            >
              <HugeiconsIcon icon={FlashIcon} size={18} strokeWidth={2} />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold">Appel éclair</p>
              <p className="text-xs text-pretty text-muted-foreground">
                Un point rapide : un minuteur visible de tous, et l’appel se termine tout seul.
              </p>
            </div>
          </div>

          <div role="group" aria-label="Durée de l'appel" className="grid grid-cols-5 gap-1 rounded-xl bg-muted/60 p-1">
            {FLASH_CALL_DURATIONS.map((duration) => {
              const isSelected = duration === minutes
              return (
                <button
                  key={duration}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setMinutes(duration)}
                  className={cn(
                    "press h-9 rounded-lg text-sm font-medium tabular-nums outline-none transition-colors [--press-scale:0.95] focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    isSelected
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {formatFlashDuration(duration)}
                </button>
              )
            })}
          </div>

          <Button
            onClick={start}
            className="h-10 w-full gap-2 rounded-full bg-voice text-voice-foreground hover:bg-voice/90"
          >
            <HugeiconsIcon icon={FlashIcon} size={16} strokeWidth={2} aria-hidden />
            <span className="truncate">
              {isDirect ? `Appeler ${title}` : "Lancer le direct"} · {formatFlashDuration(minutes)}
            </span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
