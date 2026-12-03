"use client"

import { Mic01Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { cn } from "@/lib/utils"
import type { ReplyMode } from "../hooks/use-voice-or-text"

export const MODES: Record<ReplyMode, { label: string; icon: IconSvgElement }> = {
  voice: { label: "Vocal", icon: Mic01Icon },
  text: { label: "Écrit", icon: PencilEdit02Icon },
}

interface ModeSwitchProps {
  mode: ReplyMode
  onChange: (mode: ReplyMode) => void
  disabled: boolean
  /** Ce qu'on choisit (« Votre question », « Votre réponse »), lu par les lecteurs d'écran. */
  label: string
}

/** Vocal ou écrit : deux onglets côte à côte, le choix en cours se détache. */
export function ModeSwitch({ mode, onChange, disabled, label }: ModeSwitchProps) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
      {(Object.keys(MODES) as ReplyMode[]).map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={mode === option}
          disabled={disabled}
          onClick={() => onChange(option)}
          className={cn(
            "flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            mode === option && "bg-background text-foreground shadow-xs"
          )}
        >
          <HugeiconsIcon icon={MODES[option].icon} size={16} strokeWidth={2} aria-hidden />
          {MODES[option].label}
        </button>
      ))}
    </div>
  )
}

interface SwitchModeConfirmProps {
  /** Le mode demandé ; `null` : rien à confirmer. */
  pendingMode: ReplyMode | null
  onConfirm: () => void
  onCancel: () => void
}

/** Changer de mode abandonne le brouillon commencé : on le dit, et l'on confirme. */
export function SwitchModeConfirm({ pendingMode, onConfirm, onCancel }: SwitchModeConfirmProps) {
  const toText = pendingMode === "text"
  return (
    <ConfirmDialog
      open={pendingMode !== null}
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
      title={toText ? "Passer à l'écrit ?" : "Passer au vocal ?"}
      description={`${toText ? "Votre vocal sera supprimé" : "Votre texte sera effacé"} : c'est l'un ou l'autre.`}
      confirmLabel={toText ? "Supprimer le vocal" : "Effacer le texte"}
      onConfirm={onConfirm}
    />
  )
}

/** L'erreur d'un envoi, sur place. */
export function SubmitError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
      {message}
    </p>
  )
}
