"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { SHEET_BACKDROP_CLASS } from "@/components/confirm-dialog"
import { cn } from "@/lib/utils"
import { ROUND_TABLE_ICON } from "../lib/round-table"

interface RoundTableSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  /** Monté à chaque ouverture (la fenêtre se démonte une fois fermée) : on repart de zéro. */
  children: React.ReactNode
}

/**
 * La feuille du tour de table (le lancer, y répondre) : ancrée en bas sur
 * mobile, fenêtre centrée sur grand écran, comme les autres feuilles.
 */
export function RoundTableSheet({ open, onOpenChange, title, description, children }: RoundTableSheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={SHEET_BACKDROP_CLASS} />
        <Dialog.Popup
          from="bottom"
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col gap-5 overflow-y-auto overscroll-contain rounded-t-3xl border-t bg-background p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl outline-none",
            "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:pb-6"
          )}
        >
          <div aria-hidden className="mx-auto -mt-2 h-1 w-10 shrink-0 rounded-full bg-muted sm:hidden" />
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-2xl bg-voice/12 text-voice">
              <HugeiconsIcon icon={ROUND_TABLE_ICON} size={20} strokeWidth={2} />
            </span>
            <div className="min-w-0 space-y-1">
              <Dialog.Title className="text-lg leading-tight font-semibold">{title}</Dialog.Title>
              <Dialog.Description className="text-sm text-pretty text-muted-foreground">{description}</Dialog.Description>
            </div>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
