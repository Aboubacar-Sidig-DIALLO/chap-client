"use client"

import { HeadphonesIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { motion } from "motion/react"
import { spring, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface TogetherToggleProps {
  pressed: boolean
  onPressedChange: (pressed: boolean) => void
  disabled?: boolean
  className?: string
}

/**
 * Le prochain vocal sera « à écouter ensemble » : il partira scellé, et
 * personne ne l'entendra avant que vous le lanciez pour tous à la fois.
 * Activé, le casque se remplit de la couleur de la voix d'un petit bond.
 */
export function TogetherToggle({ pressed, onPressedChange, disabled, className }: TogetherToggleProps) {
  const pop = useTempoTransition(spring.pop)

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={
        pressed
          ? "Écoute ensemble activée — touchez pour la désactiver"
          : "Écouter ensemble : le prochain vocal attendra que vous le lanciez pour tous"
      }
      title={pressed ? "Vocal à écouter ensemble" : "Faire écouter le prochain vocal à tous, au même instant"}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        "text-muted-foreground",
        pressed && "bg-voice text-voice-foreground hover:bg-voice/90 hover:text-voice-foreground",
        className
      )}
    >
      <motion.span className="inline-flex" initial={false} animate={{ scale: pressed ? 1.12 : 1 }} transition={pop}>
        <HugeiconsIcon icon={HeadphonesIcon} size={18} strokeWidth={2} />
      </motion.span>
    </Button>
  )
}
