"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { buttonVariants } from "@/components/ui/button"
import type { SessionUser } from "@/features/auth/components/session-gate"
import { ROUTES } from "@/features/auth/lib/routes"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { cn } from "@/lib/utils"

export interface ProfileNavItem {
  id: string
  label: string
}

interface ProfileChromeProps {
  user: SessionUser
  items: readonly ProfileNavItem[]
}

/**
 * Chrome sticky du profil : retour, titre, rappel d'identité, et pastilles
 * pour sauter d'une section à l'autre. Mobile-first : pastilles en largeur
 * égale, sous-titre et nom réservés aux écrans plus larges.
 */
export function ProfileChrome({ user, items }: ProfileChromeProps) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "")

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null)

    if (sections.length === 0) return

    const ratios = new Map<string, number>()

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          ratios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0)
        }
        let bestId = items[0]?.id ?? ""
        let bestRatio = -1
        for (const item of items) {
          const ratio = ratios.get(item.id) ?? 0
          if (ratio > bestRatio) {
            bestRatio = ratio
            bestId = item.id
          }
        }
        if (bestRatio > 0) setActiveId(bestId)
      },
      { rootMargin: "-16% 0px -60% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] }
    )

    for (const section of sections) observer.observe(section)
    return () => observer.disconnect()
  }, [items])

  function goTo(id: string) {
    const section = document.getElementById(id)
    if (!section) return
    section.scrollIntoView({ behavior: "smooth", block: "start" })
    setActiveId(id)
  }

  return (
    <div className="sticky top-0 z-20 -mx-4 border-b border-border/50 bg-background/85 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 backdrop-blur-lg sm:pb-2.5 lg:-mx-8 lg:px-8">
      <header className="flex items-center gap-2.5 sm:gap-3">
        <Link
          href={ROUTES.home}
          aria-label="Retour à l'accueil"
          className={buttonVariants({ variant: "ghost", size: "icon", className: "-ml-2 size-10 shrink-0" })}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={20} strokeWidth={2} />
        </Link>

        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-tight">Profil</h1>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">Compte, sécurité et préférences</p>
        </div>

        <UserAvatar
          aria-hidden
          user={{ id: user.id, name: user.name, avatarUrl: user.image ?? undefined }}
          className="size-8 shrink-0 ring-1 ring-border *:data-[slot=avatar-fallback]:text-xs *:data-[slot=avatar-fallback]:font-semibold sm:size-9"
        />
      </header>

      <nav aria-label="Sections du profil" className="mt-2 sm:mt-2.5">
        <ul className="flex gap-1 sm:gap-1.5">
          {items.map((item) => {
            const isActive = item.id === activeId
            return (
              <li key={item.id} className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => goTo(item.id)}
                  aria-current={isActive ? "true" : undefined}
                  className={cn(
                    "press h-8 w-full truncate rounded-full px-1.5 text-xs font-medium transition-colors [--press-scale:0.97] sm:px-3 sm:text-sm",
                    isActive
                      ? "bg-foreground text-background"
                      : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {item.label}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
