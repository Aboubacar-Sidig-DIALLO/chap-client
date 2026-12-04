"use client"

import { ConfirmDialog } from "@/components/confirm-dialog"

interface BlockPersonDialogProps {
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

/** Confirmation avant de bloquer un ami (débloquer, lui, est immédiat). */
export function BlockPersonDialog({ name, open, onOpenChange, onConfirm }: BlockPersonDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Bloquer ${name} ?`}
      description="Vous restez amis, mais plus rien ne passera entre vous, dans un sens comme dans l'autre : ni message, ni vocal, ni appel. Débloquez à tout moment pour tout retrouver."
      confirmLabel="Bloquer"
      onConfirm={onConfirm}
    />
  )
}
