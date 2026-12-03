"use client"

import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatedItem } from "@/components/motion/animated-list"
import { cn } from "@/lib/utils"
import { MUTED_ICON } from "./mute-icons"
import { MentionBadge, UnreadBadge } from "./unread-badge"

/**
 * Actions secondaires d'une ligne (retirer, quitter) : avec une souris, elles
 * n'apparaissent qu'au survol ou au clavier, pour une liste plus calme.
 */
export const REVEAL_ON_HOVER =
  "pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:group-focus-within/row:opacity-100 pointer-fine:data-popup-open:opacity-100"

interface ListRowProps {
  /** Avatar (ou avatars superposés). */
  leading: React.ReactNode
  title: string
  description?: React.ReactNode
  /** Rend la ligne cliquable (ex. ouvrir la conversation). */
  href?: string
  /** Rend la ligne cliquable sans quitter la page (ex. ouvrir une fiche) ; ignoré avec `href`. */
  onClick?: () => void
  /** Conversation actuellement ouverte : la ligne est mise en avant. */
  isActive?: boolean
  /** Messages reçus pas encore lus. */
  unreadCount?: number
  /** L'un d'eux vous mentionne : un « @ » le signale à côté du nombre. */
  hasUnreadMention?: boolean
  /** Conversation en sourdine : une cloche barrée suit le nom, et la pastille se fait discrète. */
  isMuted?: boolean
  /** Boutons à droite. */
  actions?: React.ReactNode
}

/**
 * Ligne d'une liste de l'accueil : carte tactile sur mobile, ligne arrondie
 * de barre latérale sur grand écran, où la conversation ouverte se détache
 * comme une carte posée sur le fond.
 */
const INTERACTIVE_CLASS =
  "flex min-w-0 flex-1 items-center gap-3 self-stretch py-2 pl-4 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted md:rounded-xl md:pl-2 md:hover:bg-transparent md:focus-visible:bg-transparent md:focus-visible:ring-[3px] md:focus-visible:ring-ring/50"

export function ListRow({
  leading,
  title,
  description,
  href,
  onClick,
  isActive = false,
  unreadCount = 0,
  hasUnreadMention = false,
  isMuted = false,
  actions,
}: ListRowProps) {
  const identity = (
    <>
      {leading}
      <span className="block min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1">
          <span className={cn("truncate font-medium simple:text-lg", unreadCount > 0 && "font-semibold")}>{title}</span>
          {isMuted && (
            <span title="Notifications coupées" className="shrink-0 text-muted-foreground">
              <HugeiconsIcon icon={MUTED_ICON} size={14} strokeWidth={2} aria-hidden />
              <span className="sr-only">, notifications coupées</span>
            </span>
          )}
        </span>
        {description && <span className="block truncate text-sm text-muted-foreground">{description}</span>}
      </span>
      <MentionBadge visible={hasUnreadMention && unreadCount > 0} />
      <UnreadBadge count={unreadCount} muted={isMuted} />
    </>
  )

  return (
    // Filet par ligne (pas de `divide-y`) : une ligne qui part sort aussitôt du flux.
    <AnimatedItem
      data-active={isActive || undefined}
      className="group/row flex border-t first:border-t-0 md:border-t-0 min-h-16 items-center gap-1 pr-2 md:min-h-14 md:rounded-xl md:transition-[background-color,box-shadow] md:hover:bg-foreground/4 md:data-active:bg-card md:data-active:shadow-xs md:data-active:ring-1 md:data-active:ring-border md:dark:data-active:bg-muted"
    >
      {href ? (
        <Link href={href} aria-current={isActive ? "page" : undefined} className={INTERACTIVE_CLASS}>
          {identity}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={INTERACTIVE_CLASS}>
          {identity}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-4 md:pl-2">{identity}</div>
      )}
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </AnimatedItem>
  )
}
