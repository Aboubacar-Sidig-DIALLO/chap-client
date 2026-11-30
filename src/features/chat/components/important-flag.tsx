"use client"

import { AlertCircleIcon, ExclamationMarkIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { motion } from "motion/react"
import { spring, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * L'importance d'un message (texte ou vocal) se dit par un « ! » — le signe que tout le monde
 * reconnaît — et la couleur `priority`, jamais par la couleur seule.
 */

interface ImportantToggleProps {
  pressed: boolean
  onPressedChange: (pressed: boolean) => void
  disabled?: boolean
  className?: string
}

/**
 * Marque le prochain message (texte ou vocal) comme important : un « ! » cerclé, voisin du « 1 »
 * de la vue unique. Activé, il se remplit de sa couleur d'un petit bond.
 */
export function ImportantToggle({ pressed, onPressedChange, disabled, className }: ImportantToggleProps) {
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
          ? "Message important activé — touchez pour le désactiver"
          : "Important : le prochain message sera mis en avant"
      }
      title={pressed ? "Message important" : "Marquer le prochain message comme important"}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        "text-muted-foreground",
        pressed && "bg-priority text-priority-foreground hover:bg-priority/90 hover:text-priority-foreground",
        className
      )}
    >
      <motion.span
        className="inline-flex"
        initial={false}
        animate={{ scale: pressed ? 1.12 : 1 }}
        transition={pop}
      >
        <HugeiconsIcon icon={AlertCircleIcon} size={18} strokeWidth={2} />
      </motion.span>
    </Button>
  )
}

/** Le « ! » seul, en blanc sur sa pastille de couleur (orbe, compteurs). */
export function ImportantMark({ size = 12, className }: { size?: number; className?: string }) {
  return <HugeiconsIcon icon={ExclamationMarkIcon} size={size} strokeWidth={3} aria-hidden className={className} />
}

/**
 * « ! Important », posé sur le bord haut d'un message marqué, du côté de son
 * auteur : lisible sans la couleur (un signe et un mot).
 */
export function ImportantBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full bg-priority py-0.5 pr-2 pl-1 text-[10.5px] leading-none font-semibold text-priority-foreground shadow-sm shadow-priority/30 ring-2 ring-background",
        className
      )}
    >
      <ImportantMark size={11} />
      Important
    </span>
  )
}
