"use client"

import Link from "next/link"
import type { SessionUser } from "@/features/auth/components/session-gate"
import { ROUTES } from "@/features/auth/lib/routes"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { QuietModeButton, QuietStatus } from "@/features/quiet-mode/components/quiet-mode-button"
import { greetingFor } from "../lib/greeting"

interface HomeHeaderProps {
  user: SessionUser
  /** Titre de la page (`h1`) ; sinon c'est la conversation ouverte à côté qui l'est. */
  isPageTitle: boolean
}

/**
 * En-tête de l'accueil sur mobile, volontairement léger : l'avatar (vers le
 * profil, qui réunit apparence, réglages et déconnexion), la salutation, et
 * « Ne pas déranger », seul réglage qu'on touche souvent.
 * Sur grand écran, la marque, la barre de compte et le panneau de bienvenue le remplacent.
 */
export function HomeHeader({ user, isPageTitle }: HomeHeaderProps) {
  const Title = isPageTitle ? "h1" : "p"

  return (
    <header className="flex items-center gap-3 md:hidden">
      <Link
        href={ROUTES.profile}
        aria-label="Profil et réglages"
        title="Profil et réglages"
        className="press rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <UserAvatar user={{ id: user.id, name: user.name, avatarUrl: user.image ?? undefined }} size="lg" />
      </Link>
      <div className="min-w-0 flex-1">
        <Title className="truncate text-2xl font-semibold tracking-tight">{greetingFor(user.name)}</Title>
        <p className="truncate text-sm text-muted-foreground">
          <QuietStatus fallback="Avec qui voulez-vous parler aujourd'hui ?" />
        </p>
      </div>
      <QuietModeButton />
    </header>
  )
}
