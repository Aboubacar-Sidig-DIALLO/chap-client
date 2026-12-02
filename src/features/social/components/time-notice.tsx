import { Alert02Icon, HourglassIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { cn } from "@/lib/utils"

const TONES = {
  /** Rien d'échu : un rappel neutre. */
  neutral: { icon: null, className: "text-muted-foreground" },
  /** Une échéance à venir (dissolution, appel prévu), dans la couleur de la voix. */
  info: { icon: HourglassIcon, className: "bg-voice/8 text-voice" },
  /** Une date qui ne convient pas. */
  problem: { icon: Alert02Icon, className: "bg-destructive/8 text-destructive" },
} as const

/**
 * Ce qu'implique la date ou l'heure choisie, en une phrase sous le
 * sélecteur (durée d'un groupe, appel prévu). Lue aux lecteurs d'écran
 * quand elle change (`aria-live`).
 */
export function TimeNotice({
  tone,
  icon: customIcon,
  id,
  children,
}: {
  tone: keyof typeof TONES
  /** Remplace l'icône du ton (ex. un téléphone pour un appel prévu). */
  icon?: IconSvgElement
  id?: string
  children: React.ReactNode
}) {
  const { className } = TONES[tone]
  const icon = tone === "neutral" ? null : (customIcon ?? TONES[tone].icon)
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
