"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { ActionSheet } from "@/components/action-sheet"
import { ROUND_TABLE_ICON } from "../lib/round-table"

interface RoundTableSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  /** Monté à chaque ouverture (la fenêtre se démonte une fois fermée) : on repart de zéro. */
  children: React.ReactNode
}

/** La feuille du tour de table (le lancer, y répondre), comme les autres feuilles d'action. */
export function RoundTableSheet({ open, onOpenChange, title, description, children }: RoundTableSheetProps) {
  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      icon={<HugeiconsIcon icon={ROUND_TABLE_ICON} size={20} strokeWidth={2} />}
      title={title}
      description={description}
    >
      {children}
    </ActionSheet>
  )
}
