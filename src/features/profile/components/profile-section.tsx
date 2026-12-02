"use client"

import { useId } from "react"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { cn } from "@/lib/utils"

/** Marge sous le chrome sticky (mobile plus bas, desktop un peu plus haut). */
export const PROFILE_SCROLL_MT = "scroll-mt-28 sm:scroll-mt-32 lg:scroll-mt-36"

interface ProfileSectionProps {
  /** Ancre de défilement (navigation, liens d'email…). */
  id?: string
  title: string
  /** Une ligne sous le titre : à quoi sert le bloc. Masquée sur très petit écran si trop longue. */
  description?: string
  icon?: IconSvgElement
  children: React.ReactNode
  className?: string
}

/**
 * Section du profil : titre compact avec icône, description courte, puis le
 * contenu. Pensée mobile-first (titre d'abord, détail à partir de `sm`).
 */
export function ProfileSection({ id, title, description, icon, children, className }: ProfileSectionProps) {
  const titleId = useId()
  const descriptionId = useId()

  return (
    <section
      id={id}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className={cn(PROFILE_SCROLL_MT, "flex flex-col gap-2 sm:gap-2.5", className)}
    >
      <header className="flex flex-col gap-0.5 px-0.5 sm:px-1">
        <h2 id={titleId} className="flex items-center gap-2 text-sm font-semibold tracking-tight">
          {icon && (
            <span
              aria-hidden
              className="grid size-6 shrink-0 place-items-center rounded-lg bg-foreground/6 text-foreground/70"
            >
              <HugeiconsIcon icon={icon} strokeWidth={2} className="size-3.5" />
            </span>
          )}
          {title}
        </h2>
        {description && (
          <p id={descriptionId} className="text-xs text-pretty text-muted-foreground line-clamp-2">
            {description}
          </p>
        )}
      </header>
      {children}
    </section>
  )
}

/** Carte unique qui regroupe plusieurs lignes de réglages (filets). */
export function ProfileCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("divide-y overflow-hidden rounded-3xl border bg-card", className)}>{children}</div>
}
