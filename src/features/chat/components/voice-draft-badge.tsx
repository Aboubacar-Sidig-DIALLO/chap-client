import { Mic01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"

/**
 * Pastille « Vocal non envoyé » : un vocal enregistré attend dans cette
 * conversation, gardé en mémoire quand on l'a quittée en pleine réécoute.
 */
export function VoiceDraftBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-voice/12 px-2 py-0.5 text-[11px] font-medium text-voice simple:text-sm",
        className
      )}
    >
      <HugeiconsIcon icon={Mic01Icon} size={12} strokeWidth={2} aria-hidden />
      Vocal non envoyé
    </span>
  )
}
