import { cn } from "@/lib/utils"
import type { MessageStatus } from "../types"
import { ImportantBadge } from "./important-flag"

interface MessageBubbleProps extends React.ComponentProps<"div"> {
  isOwn: boolean
  status?: MessageStatus
  /** Suit une autre bulle du même auteur : elles se soudent côté auteur. */
  isFollowUp?: boolean
  /**
   * Marqué important : sa pastille « ! Important » sur le bord haut, du côté
   * de l'auteur ; reçu, une teinte qui le détache des autres.
   */
  isImportant?: boolean
  /** Il vous mentionne : un liseré de la couleur des mentions le signale. */
  isMentioningYou?: boolean
}

export function MessageBubble({
  isOwn,
  status,
  isFollowUp = false,
  isImportant = false,
  isMentioningYou = false,
  className,
  children,
  ...props
}: MessageBubbleProps) {
  return (
    <div
      data-slot="message-bubble"
      data-variant={isOwn ? "own" : "other"}
      data-status={status}
      data-follow-up={isFollowUp || undefined}
      data-important={isImportant || undefined}
      data-mentioned={isMentioningYou || undefined}
      className={cn(
        // 15 px sur mobile : confort de lecture des messageries natives.
        // Largeur max. relative à la colonne des messages (`@container` du message).
        "relative w-fit max-w-[85cqw] rounded-2xl px-3.5 py-2 text-[15px] leading-snug whitespace-pre-wrap wrap-break-word sm:max-w-[75cqw] sm:text-sm sm:leading-relaxed",
        // L'entrée est animée par le message (Motion) ; ici, seul le changement de statut.
        "transition-[opacity,background-color,color]",
        "data-[variant=other]:rounded-bl-md data-[variant=other]:bg-muted",
        "data-[variant=own]:rounded-br-md data-[variant=own]:bg-primary data-[variant=own]:text-primary-foreground",
        "data-follow-up:data-[variant=other]:rounded-tl-md data-follow-up:data-[variant=own]:rounded-tr-md",
        // Important : une place pour la pastille ; reçu, teinte et liseré de sa couleur.
        "data-important:mt-3 data-important:min-w-28 data-important:pt-2.5",
        "data-important:data-[variant=other]:bg-priority/8 data-important:data-[variant=other]:ring-1 data-important:data-[variant=other]:ring-priority/25 data-important:data-[variant=other]:ring-inset",
        // Vous mentionne : liseré et teinte légère (l'importance, si elle est là, l'emporte).
        "data-mentioned:not-data-important:bg-voice/8 data-mentioned:not-data-important:ring-1 data-mentioned:not-data-important:ring-voice/25 data-mentioned:not-data-important:ring-inset",
        "data-[status=sending]:opacity-60",
        "data-[status=failed]:bg-destructive/10 data-[status=failed]:text-destructive",
        className
      )}
      {...props}
    >
      {isImportant && (
        <ImportantBadge className={cn("absolute -top-2.5 whitespace-nowrap", isOwn ? "right-3" : "left-3")} />
      )}
      {children}
    </div>
  )
}
