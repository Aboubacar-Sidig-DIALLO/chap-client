"use client"

import { PinIcon, PinOffIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { MenuItem } from "@/components/ui/menu"
import { PIN_LIMIT_HINT, type PinControl } from "../lib/pins"

/**
 * « Épingler en haut » ou « Désépingler », dans le menu d'une conversation.
 * La limite atteinte, l'option reste visible mais grisée, avec sa raison.
 */
export function PinMenuItem({ pin }: { pin: PinControl }) {
  const isFull = !pin.isPinned && !pin.canPin

  return (
    <MenuItem disabled={isFull} onClick={() => pin.onChange(!pin.isPinned)}>
      <HugeiconsIcon icon={pin.isPinned ? PinOffIcon : PinIcon} strokeWidth={2} />
      <span className="flex flex-col">
        {pin.isPinned ? "Désépingler" : "Épingler en haut"}
        {isFull && <span className="text-xs text-muted-foreground">{PIN_LIMIT_HINT}</span>}
      </span>
    </MenuItem>
  )
}
