"use client"

import { Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { MIN_PASSWORD_LENGTH } from "@/features/auth/lib/password"
import { cn } from "@/lib/utils"

interface PasswordChecklistProps {
  password: string
  /** Si fourni : coche aussi la confirmation. */
  confirmation?: string
}

interface ChecklistItem {
  id: string
  label: string
  done: boolean
  detail: string | null
}

/**
 * Règles du nouveau mot de passe, cochées au fil de la saisie — plus parlantes
 * qu'un hint figé sous le champ.
 */
export function PasswordChecklist({ password, confirmation }: PasswordChecklistProps) {
  const hasLength = password.length >= MIN_PASSWORD_LENGTH
  const items: ChecklistItem[] = [
    {
      id: "length",
      label: `Au moins ${MIN_PASSWORD_LENGTH} caractères`,
      done: hasLength,
      detail: password.length > 0 && !hasLength ? `${password.length}/${MIN_PASSWORD_LENGTH}` : null,
    },
  ]

  if (confirmation !== undefined) {
    items.push({
      id: "match",
      label: "Les deux nouveaux correspondent",
      done: confirmation.length > 0 && password === confirmation,
      detail: null,
    })
  }

  return (
    <ul className="flex flex-col gap-1.5 px-0.5" aria-live="polite">
      {items.map((item) => (
        <ChecklistRow key={item.id} item={item} />
      ))}
    </ul>
  )
}

function ChecklistRow({ item }: { item: ChecklistItem }) {
  return (
    <li
      className={cn(
        "flex items-center gap-2 text-xs transition-colors",
        item.done ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-4 shrink-0 place-items-center rounded-full border transition-colors",
          item.done
            ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-emerald-950"
            : "border-border"
        )}
      >
        {item.done && <HugeiconsIcon icon={Tick02Icon} size={10} strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">{item.label}</span>
      {item.detail && <span className="tabular-nums text-muted-foreground/80">{item.detail}</span>}
      <span className="sr-only">{item.done ? "rempli" : "à faire"}</span>
    </li>
  )
}
