"use client"

import { useState } from "react"
import { FlashIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ActionSheet } from "@/components/action-sheet"
import { Button } from "@/components/ui/button"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { cn } from "@/lib/utils"
import {
  DEFAULT_FLASH_CALL_MINUTES,
  FLASH_CALL_DURATIONS,
  type FlashCallDuration,
  formatFlashDuration,
} from "../lib/flash-call"
import { useCall } from "./call-provider"

/**
 * L'appel éclair est-il proposé ? Pas pendant un appel (ni quand un direct
 * est en cours), ni quand appeler vous est interdit (l'appel ordinaire dit
 * pourquoi), ni en mode simplifié (un seul geste pour appeler).
 */
export function useCanFlashCall(restriction: string | null) {
  const { call, isInCall } = useCall()
  const isSimple = useSimpleMode()
  return !isSimple && !restriction && !isInCall && call.participants.length === 0
}

interface FlashCallSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Appel éclair : on choisit sa durée, puis on appelle. L'appel se terminera
 * tout seul à l'heure dite — moins engageant qu'un appel, on ose plus facilement.
 */
export function FlashCallSheet({ open, onOpenChange }: FlashCallSheetProps) {
  const { isDirect, title, startFlashCall } = useCall()
  const [minutes, setMinutes] = useState<FlashCallDuration>(DEFAULT_FLASH_CALL_MINUTES)

  function start() {
    onOpenChange(false)
    startFlashCall(minutes)
  }

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      icon={<HugeiconsIcon icon={FlashIcon} size={20} strokeWidth={2} />}
      title="Appel éclair"
      description="Un point rapide : un minuteur visible de tous, et l’appel se termine tout seul."
    >
      <div role="group" aria-label="Durée de l'appel" className="grid grid-cols-5 gap-1 rounded-2xl bg-muted/60 p-1">
        {FLASH_CALL_DURATIONS.map((duration) => {
          const isSelected = duration === minutes
          return (
            <button
              key={duration}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setMinutes(duration)}
              className={cn(
                "press h-11 rounded-xl text-sm font-medium tabular-nums outline-none transition-colors [--press-scale:0.95] focus-visible:ring-[3px] focus-visible:ring-ring/50",
                isSelected ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {formatFlashDuration(duration)}
            </button>
          )
        })}
      </div>

      <Button
        onClick={start}
        className="h-12 w-full gap-2 rounded-full bg-voice text-base text-voice-foreground hover:bg-voice/90"
      >
        <HugeiconsIcon icon={FlashIcon} size={18} strokeWidth={2} aria-hidden />
        <span className="truncate">
          {isDirect ? `Appeler ${title}` : "Lancer le direct"} · {formatFlashDuration(minutes)}
        </span>
      </Button>
    </ActionSheet>
  )
}
