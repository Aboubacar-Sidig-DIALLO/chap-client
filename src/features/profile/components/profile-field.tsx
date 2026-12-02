"use client"

import { useId } from "react"
import { PencilEdit02Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { FormError } from "@/features/auth/components/form-error"

interface ProfileFieldProps {
  /** Avatar ou icône, à gauche. */
  leading: React.ReactNode
  /** « Nom ou pseudo » */
  label: string
  /** Qui le voit : « visible par vos amis ». */
  caption: string
  value: string
  isEditing: boolean
  onEdit: () => void
  /** Vient d'être enregistré : une coche remplace un instant le crayon. */
  isSaved?: boolean
  /** Ce qui remplace la ligne pendant la modification (`ProfileFieldEditor`). */
  editor: React.ReactNode
}

/**
 * Une information du compte, en ligne de réglages : sa valeur, qui la voit,
 * et un crayon. Toute la ligne se touche pour la modifier ; elle devient
 * alors, sur place, un champ avec « Annuler » et « Enregistrer ».
 */
export function ProfileField({
  leading,
  label,
  caption,
  value,
  isEditing,
  onEdit,
  isSaved = false,
  editor,
}: ProfileFieldProps) {
  return (
    <AutoHeight>
      <Swap swapKey={isEditing ? "editor" : "display"}>
        {isEditing ? (
          editor
        ) : (
          <>
            <button
              type="button"
              onClick={onEdit}
              className="flex w-full items-center gap-3 px-3 py-3 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-4"
            >
              {leading}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs text-muted-foreground">
                  {label} · {caption}
                </span>
                <span className="block truncate font-medium">{value}</span>
              </span>
              <span className="sr-only">Modifier</span>
              <span
                aria-hidden
                className={isSaved ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}
              >
                <Swap swapKey={isSaved ? "saved" : "edit"} className="grid size-8 place-items-center">
                  <HugeiconsIcon icon={isSaved ? Tick02Icon : PencilEdit02Icon} size={18} strokeWidth={2} />
                </Swap>
              </span>
            </button>
            {/* Hors du bouton : annoncé aux lecteurs d'écran au moment de l'enregistrement. */}
            <span role="status" className="sr-only">
              {isSaved ? `${label} enregistré` : ""}
            </span>
          </>
        )}
      </Swap>
    </AutoHeight>
  )
}

interface ProfileFieldEditorProps {
  label: string
  /** Le champ lui-même (avec `autoFocus`). */
  children: React.ReactNode
  /** Identifiant du message d'erreur, à relier au champ (`aria-describedby`). */
  errorId: string
  error: string | null
  /** Ce qu'il faut savoir avant d'enregistrer. */
  hint?: React.ReactNode
  submitLabel: string
  pendingLabel: string
  isSubmitting: boolean
  canSubmit: boolean
  onSubmit: () => void
  onCancel: () => void
}

/**
 * Le champ d'une ligne en cours de modification : son libellé, une aide
 * éventuelle, et « Annuler » / « Enregistrer ». Échap annule.
 */
export function ProfileFieldEditor({
  label,
  children,
  errorId,
  error,
  hint,
  submitLabel,
  pendingLabel,
  isSubmitting,
  canSubmit,
  onSubmit,
  onCancel,
}: ProfileFieldEditorProps) {
  const labelId = useId()

  return (
    <form
      noValidate
      aria-labelledby={labelId}
      onSubmit={(event) => {
        event.preventDefault()
        if (canSubmit) onSubmit()
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !isSubmitting) onCancel()
      }}
      className="flex flex-col gap-3 p-4"
    >
      <p id={labelId} className="px-1 text-xs font-medium text-muted-foreground">
        {label}
      </p>
      {children}
      <FormError id={errorId} gap={0}>
        {error}
      </FormError>
      {hint && <p className="px-1 text-xs text-pretty text-muted-foreground">{hint}</p>}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={isSubmitting} onClick={onCancel} className="h-10 rounded-full px-4">
          Annuler
        </Button>
        <Button type="submit" disabled={!canSubmit} className="h-10 rounded-full px-5">
          {isSubmitting ? (
            <>
              <Spinner /> {pendingLabel}
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </form>
  )
}
