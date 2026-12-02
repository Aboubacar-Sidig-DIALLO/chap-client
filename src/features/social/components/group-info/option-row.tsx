"use client"

import { Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { cn } from "@/lib/utils"

interface OptionRowProps extends Omit<React.ComponentProps<"button">, "title"> {
  icon: IconSvgElement
  title: string
  hint: string
  /** `neutral` : une action à part (ex. garder le groupe, plutôt qu'une durée). */
  tone?: "voice" | "neutral"
  /** Choix retenu, dans une liste à valider ensuite : teinté, et coché. */
  isSelected?: boolean
  trailing?: React.ReactNode
}

/** Un choix dans une liste de réglages : son symbole, son nom, et ce qu'il implique (une date…). */
export function OptionRow({
  icon,
  title,
  hint,
  tone = "voice",
  isSelected = false,
  trailing,
  className,
  ...props
}: OptionRowProps) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-15 w-full items-center gap-3 px-3.5 py-3 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/60 disabled:pointer-events-none disabled:opacity-50",
        isSelected && "bg-voice/8 hover:bg-voice/10",
        className
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl transition-colors",
          isSelected ? "bg-voice text-voice-foreground" : tone === "voice" ? "bg-voice/12 text-voice" : "bg-muted text-foreground/70"
        )}
      >
        <HugeiconsIcon icon={icon} size={18} strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className={cn("block truncate text-xs tabular-nums", isSelected ? "text-voice" : "text-muted-foreground")}>
          {hint}
        </span>
      </span>
      {trailing ??
        (isSelected && (
          <HugeiconsIcon icon={Tick02Icon} size={18} strokeWidth={2.2} aria-hidden className="shrink-0 text-voice" />
        ))}
    </button>
  )
}
