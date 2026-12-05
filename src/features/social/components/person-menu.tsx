"use client"

import { useState } from "react"
import {
  HeartCheckIcon,
  HourglassIcon,
  MoreHorizontalIcon,
  UserBlock01Icon,
  UserRemove01Icon,
  UserUnlock01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { buttonVariants } from "@/components/ui/button"
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu"
import { cn } from "@/lib/utils"
import type { PinControl } from "../lib/pins"
import { PinMenuItem } from "./pin-menu-item"

interface PersonMenuProps {
  name: string
  /** Vous l'avez bloqué : le menu propose de le débloquer. */
  isBlocked: boolean
  /** Le retirer de vos amis (absent : l'option n'est pas proposée). */
  onRemoveFriend?: () => void
  /** Bloquer (`true`) ou débloquer (`false`). */
  onSetBlocked: (blocked: boolean) => void
  /** L'épingler en haut de l'accueil (absent : l'option n'est pas proposée). */
  pin?: PinControl
  /** Ami tempo : garder le lien, ou se raviser (absent : l'option n'est pas proposée). */
  keep?: KeepControl
  triggerClassName?: string
}

export interface KeepControl {
  isKept: boolean
  onChange: (kept: boolean) => void
}

/**
 * Le « … » d'un ami dans la liste : l'épingler en haut, bloquer / débloquer,
 * et éventuellement le retirer. Plusieurs actions → un menu. En conversation,
 * préférer `BlockPersonButton` (icône directe).
 * Bloquer et retirer se confirment ; épingler et débloquer sont immédiats.
 */
export function PersonMenu({
  name,
  isBlocked,
  onRemoveFriend,
  onSetBlocked,
  pin,
  keep,
  triggerClassName,
}: PersonMenuProps) {
  const [confirming, setConfirming] = useState<"remove" | "block" | null>(null)
  const close = (open: boolean) => !open && setConfirming(null)

  return (
    <>
      <Menu>
        <MenuTrigger
          aria-label={`Plus d'actions pour ${name}`}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "size-10 text-muted-foreground data-popup-open:bg-muted sm:size-8",
            triggerClassName
          )}
        >
          <HugeiconsIcon icon={MoreHorizontalIcon} size={18} strokeWidth={2} />
        </MenuTrigger>
        <MenuContent>
          {pin && <PinMenuItem pin={pin} />}
          {keep && (
            <MenuItem onClick={() => keep.onChange(!keep.isKept)}>
              <HugeiconsIcon icon={keep.isKept ? HourglassIcon : HeartCheckIcon} strokeWidth={2} />
              {keep.isKept ? "Ne plus garder le lien" : "Garder ce lien"}
            </MenuItem>
          )}
          {isBlocked ? (
            <MenuItem onClick={() => onSetBlocked(false)}>
              <HugeiconsIcon icon={UserUnlock01Icon} strokeWidth={2} />
              Débloquer
            </MenuItem>
          ) : (
            <MenuItem tone="destructive" onClick={() => setConfirming("block")}>
              <HugeiconsIcon icon={UserBlock01Icon} strokeWidth={2} />
              Bloquer
            </MenuItem>
          )}
          {onRemoveFriend && (
            <MenuItem tone="destructive" onClick={() => setConfirming("remove")}>
              <HugeiconsIcon icon={UserRemove01Icon} strokeWidth={2} />
              Retirer de vos amis
            </MenuItem>
          )}
        </MenuContent>
      </Menu>

      <ConfirmDialog
        open={confirming === "block"}
        onOpenChange={close}
        title={`Bloquer ${name} ?`}
        description="Vous restez amis, mais plus rien ne passera entre vous, dans un sens comme dans l'autre : ni message, ni vocal, ni appel. Débloquez à tout moment pour tout retrouver."
        confirmLabel="Bloquer"
        onConfirm={() => onSetBlocked(true)}
      />
      {onRemoveFriend && (
        <ConfirmDialog
          open={confirming === "remove"}
          onOpenChange={close}
          title={`Retirer ${name} de vos amis ?`}
          description="Vous pourrez lui renvoyer une demande plus tard."
          confirmLabel="Retirer"
          onConfirm={onRemoveFriend}
        />
      )}
    </>
  )
}
