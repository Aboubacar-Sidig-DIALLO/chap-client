"use client"

import { ArrowLeft01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { SHEET_BACKDROP_CLASS } from "@/components/confirm-dialog"
import { cn } from "@/lib/utils"

/** Couleur d'accent de la pastille d'icône, celle de la fonctionnalité. */
const ACCENT_CLASS = {
  voice: "bg-voice/12 text-voice",
  read: "bg-read/12 text-read",
  neutral: "bg-muted text-foreground",
} as const

export type ActionSheetAccent = keyof typeof ACCENT_CLASS

interface ActionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Icône déjà rendue, posée dans une pastille aux couleurs de `accent`. */
  icon?: React.ReactNode
  accent?: ActionSheetAccent
  title: React.ReactNode
  description?: React.ReactNode
  /** Reçoit le focus à la fermeture ; à défaut, l'élément qui l'avait à l'ouverture. */
  finalFocus?: React.RefObject<HTMLElement | null>
  /** Étape suivante d'une feuille : une flèche de retour remplace l'icône. */
  onBack?: () => void
  /** Monté à chaque ouverture (la feuille se démonte une fois fermée) : on repart de zéro. */
  children: React.ReactNode
}

/**
 * Feuille d'action : ancrée en bas sur mobile (à portée de pouce, poignée
 * comprise), fenêtre centrée sur grand écran. Toutes les actions secondaires
 * de la conversation s'y ouvrent, pour un seul et même geste partout.
 */
export function ActionSheet({
  open,
  onOpenChange,
  icon,
  accent = "voice",
  title,
  description,
  finalFocus,
  onBack,
  children,
}: ActionSheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={SHEET_BACKDROP_CLASS} />
        <Dialog.Popup
          from="bottom"
          finalFocus={finalFocus}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col gap-5 overflow-y-auto overscroll-contain rounded-t-3xl border-t bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl outline-none",
            "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:p-6"
          )}
        >
          <div aria-hidden className="mx-auto -mt-1 h-1 w-10 shrink-0 rounded-full bg-muted sm:hidden" />
          <div className="flex items-start gap-3">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="Retour"
                className="press -ml-1 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <HugeiconsIcon icon={ArrowLeft01Icon} size={20} strokeWidth={2} />
              </button>
            ) : (
              icon && (
              <span
                aria-hidden
                className={cn("grid size-10 shrink-0 place-items-center rounded-2xl", ACCENT_CLASS[accent])}
              >
                {icon}
              </span>
              )
            )}
            <div className="min-w-0 space-y-1">
              <Dialog.Title className="text-lg leading-tight font-semibold">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="text-sm text-pretty text-muted-foreground">{description}</Dialog.Description>
              )}
            </div>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
