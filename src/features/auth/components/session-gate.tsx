"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { Spinner } from "@/components/ui/spinner"
import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"
import { leaveToSignIn } from "../lib/leave-to-sign-in"

export interface SessionUser {
  id: string
  name: string
  email: string
  image?: string | null
  /** Plugin Admin de Better Auth : `admin` ouvre l'administration. */
  role?: string | null
}

interface SessionGateProps {
  children: (user: SessionUser) => React.ReactNode
  /** Emplacement de l'attente, le temps de vérifier la session. */
  fallbackClassName?: string
}

/**
 * Réserve une page aux utilisateurs connectés. Sans session (première visite,
 * ou session fermée depuis un autre appareil), direction une page de
 * connexion vierge, qui ramènera ensuite ici (ex. une invitation).
 */
export function SessionGate({ children, fallbackClassName }: SessionGateProps) {
  const pathname = usePathname()
  const { data: session, isPending } = authClient.useSession()

  // Better Auth dit que personne n'est connecté : on quitte la page.
  useEffect(() => {
    if (!isPending && !session) leaveToSignIn(pathname)
  }, [isPending, session, pathname])

  if (!session) {
    return (
      <div aria-busy className={cn("flex min-h-dvh items-center justify-center", fallbackClassName)}>
        <Spinner size={24} className="text-muted-foreground" />
      </div>
    )
  }

  return children(session.user)
}
