import { Alert02Icon, HourglassIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"

const TONES = {
  /** Le groupe dure : un rappel neutre. */
  neutral: { icon: null, className: "text-muted-foreground" },
  /** Éphémère : quand il disparaîtra, dans la couleur de la voix. */
  ephemeral: { icon: HourglassIcon, className: "bg-voice/8 text-voice" },
  /** Une date qui ne convient pas. */
  problem: { icon: Alert02Icon, className: "bg-destructive/8 text-destructive" },
} as const

/**
 * Ce que le choix de durée implique, en une phrase sous le sélecteur. Lue
 * aux lecteurs d'écran quand elle change (`aria-live`).
 */
export function LifetimeNotice({
  tone,
  id,
  children,
}: {
  tone: keyof typeof TONES
  id?: string
  children: React.ReactNode
}) {
  const { icon, className } = TONES[tone]
  return (
    <p
      id={id}
      aria-live="polite"
      className={cn(
        "flex items-start gap-2 rounded-xl px-3 py-2 text-xs text-pretty transition-colors",
        tone === "neutral" && "px-1 py-0",
        className
      )}
    >
      {icon && <HugeiconsIcon icon={icon} size={14} strokeWidth={2} aria-hidden className="mt-px shrink-0" />}
      {children}
    </p>
  )
}
