"use client"

import { Clock01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimateIcon } from "@animate-ui/react/icons"
import { Cancel01 } from "@/components/animate-ui/icons/hugeicons/cancel-01"
import { useNow } from "@/features/social/hooks/use-now"
import { cn } from "@/lib/utils"
import { formatScheduledAt } from "../lib/schedule-time"

interface ScheduleArmedBarProps {
  armedAt: Date
  /** Refus du serveur (heure dépassée, droits retirés…), à la place de la consigne. */
  error: string | null
  onDisarm: () => void
}

/**
 * Composant: ScheduleArmedBar
 * Rôle: au-dessus de la saisie comme de l'orbe, rappelle que le prochain
 * envoi est programmé, et à quelle heure ; la croix revient à l'envoi immédiat.
 */
export function ScheduleArmedBar({ armedAt, error, onDisarm }: ScheduleArmedBarProps) {
  const now = useNow()
  const when = formatScheduledAt(armedAt, new Date(now))

  return (
    <div className="flex items-center gap-2 rounded-2xl border bg-background/95 py-1.5 pr-1 pl-2.5 text-xs shadow-xs backdrop-blur">
      <HugeiconsIcon icon={Clock01Icon} size={16} strokeWidth={2} aria-hidden className="shrink-0 text-voice" />
      <p role="status" className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate">
          <span className="font-semibold text-voice">Envoi programmé</span> · {when}
        </span>
        <span role={error ? "alert" : undefined} className={cn("truncate", error ? "text-destructive" : "text-muted-foreground")}>
          {error ?? "Texte, fichiers, selfie ou vocal : le prochain envoi partira à cette heure"}
        </span>
      </p>
      <AnimateIcon animateOnHover animateOnTap asChild>
        <button
          type="button"
          onClick={onDisarm}
          aria-label="Ne plus programmer : envoyer tout de suite"
          className="press grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <Cancel01 size={16} />
        </button>
      </AnimateIcon>
    </div>
  )
}
