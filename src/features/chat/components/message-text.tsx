import { cn } from "@/lib/utils"
import { segmentMentions } from "../lib/mentions"
import type { ChatUser } from "../types"

interface MessageTextProps {
  content: string
  /** Les membres mentionnés, tels que vérifiés par le serveur. */
  mentions?: ChatUser[]
  currentUserId: string
  /** Dans sa propre bulle (fond de la couleur principale). */
  isOwn: boolean
}

/**
 * Le texte d'un message, ses mentions mises en valeur : « @Aboubacar » en
 * gras, et sur une pastille quand c'est vous qu'on interpelle.
 */
export function MessageText({ content, mentions, currentUserId, isOwn }: MessageTextProps) {
  if (!mentions?.length) return content

  return segmentMentions(content, mentions).map((segment, index) =>
    segment.type === "text" ? (
      segment.text
    ) : (
      <span
        key={index}
        data-self={segment.user.id === currentUserId || undefined}
        title={segment.user.id === currentUserId ? "Vous êtes mentionné" : segment.user.name}
        className={cn(
          "rounded-md font-semibold box-decoration-clone",
          isOwn ? "underline decoration-primary-foreground/40 underline-offset-2" : "text-voice",
          "data-self:bg-voice/15 data-self:px-1"
        )}
      >
        {segment.text}
      </span>
    )
  )
}
