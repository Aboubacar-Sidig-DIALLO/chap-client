"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft01Icon, BookOpen01Icon, UserMultipleIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { buttonVariants } from "@/components/ui/button"
import { ROUTES } from "@/features/auth/lib/routes"
import { cn } from "@/lib/utils"

const SECTIONS: { href: string; label: string; icon: IconSvgElement; isActive: (path: string) => boolean }[] = [
  { href: ROUTES.admin, label: "Comptes", icon: UserMultipleIcon, isActive: (path) => path === ROUTES.admin },
  {
    href: ROUTES.adminFeatures,
    label: "Fonctionnalités",
    icon: BookOpen01Icon,
    isActive: (path) => path.startsWith(ROUTES.adminFeatures),
  },
]

interface AdminHeaderProps {
  subtitle: string
  /** Bouton d'action à droite du titre (« Ajouter »). */
  action?: React.ReactNode
}

/** En-tête commun de l'administration : retour, titre, et ses rubriques. */
export function AdminHeader({ subtitle, action }: AdminHeaderProps) {
  const pathname = usePathname()

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-2">
        <Link
          href={ROUTES.home}
          aria-label="Retour à l'application"
          className={buttonVariants({ variant: "ghost", size: "icon", className: "-ml-2 size-10 shrink-0" })}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={20} strokeWidth={2} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold tracking-tight">Administration</h1>
          <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
        </div>
        {action}
      </header>

      <nav aria-label="Rubriques de l'administration" className="flex gap-1 self-start rounded-full bg-muted p-1">
        {SECTIONS.map((section) => {
          const isActive = section.isActive(pathname)
          return (
            <Link
              key={section.href}
              href={section.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "press flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                isActive ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <HugeiconsIcon icon={section.icon} size={16} strokeWidth={2} aria-hidden />
              {section.label}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
