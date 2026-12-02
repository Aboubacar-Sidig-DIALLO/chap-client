"use client"

import { useState } from "react"
import { UserBlock01Icon, UserUnlock01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"

interface BlockPersonButtonProps {
  name: string
  /** Vous l'avez bloqué : le bouton propose de le débloquer. */
  isBlocked: boolean
  /** Bloquer (`true`) ou débloquer (`false`). */
  onSetBlocked: (blocked: boolean) => void
}

/**
 * Bloquer ou débloquer depuis l'en-tête d'une conversation.
 * Icône directe (pas de menu « … ») : une intention, un geste.
 * Bloquer se confirme ; débloquer est immédiat.
 */
export function BlockPersonButton({ name, isBlocked, onSetBlocked }: BlockPersonButtonProps) {
  const [isConfirming, setIsConfirming] = useState(false)
  const isSimple = useSimpleMode()

  if (isBlocked) {
    return (
      <Button
        variant={isSimple ? "outline" : "ghost"}
        size={isSimple ? "lg" : "icon"}
        onClick={() => onSetBlocked(false)}
        aria-label={`Débloquer ${name}`}
        title={`Débloquer ${name}`}
        className={
          isSimple
            ? "h-11 gap-2 rounded-full border-destructive/40 pr-4 pl-3 text-base text-destructive hover:text-destructive"
            : "size-10 text-destructive hover:bg-destructive/10 hover:text-destructive sm:size-9"
        }
      >
        <HugeiconsIcon icon={UserUnlock01Icon} size={20} strokeWidth={1.8} />
        {isSimple && <span aria-hidden>Débloquer</span>}
      </Button>
    )
  }

  return (
    <>
      <Button
        variant={isSimple ? "outline" : "ghost"}
        size={isSimple ? "lg" : "icon"}
        onClick={() => setIsConfirming(true)}
        aria-label={`Bloquer ${name}`}
        title={`Bloquer ${name}`}
        className={
          isSimple
            ? "h-11 gap-2 rounded-full pr-4 pl-3 text-base text-muted-foreground"
            : "size-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:size-9"
        }
      >
        <HugeiconsIcon icon={UserBlock01Icon} size={20} strokeWidth={1.8} />
        {isSimple && <span aria-hidden>Bloquer</span>}
      </Button>

      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={`Bloquer ${name} ?`}
        description="Vous restez amis, mais plus rien ne passera entre vous, dans un sens comme dans l'autre : ni message, ni vocal, ni appel. Débloquez à tout moment pour tout retrouver."
        confirmLabel="Bloquer"
        onConfirm={() => onSetBlocked(true)}
      />
    </>
  )
}
