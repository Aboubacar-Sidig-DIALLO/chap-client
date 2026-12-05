"use client"

import { createContext, use, useEffect, useState, useSyncExternalStore } from "react"
import { usePathname } from "next/navigation"
import { activeCall } from "../lib/active-call"
import { CallSession, type CallSnapshot } from "../lib/call-session"
import type { CallSocket } from "../lib/call-socket"
import { useActiveCall } from "../hooks/use-active-call"

/** Ce que peuvent faire le propriétaire et les administrateurs d'un groupe pendant son appel. */
export interface GroupCallControls {
  /** Le groupe : de quoi lister ses membres, pour les faire venir. */
  groupId: string
  /** Ouvre l'invitation d'une personne extérieure (lien à usage unique). */
  onInviteGuest: () => void
}

interface CallContextValue {
  call: CallSnapshot
  session: CallSession
  /**
   * Appel entre deux amis : il sonne chez l'autre, qui répond ou refuse, et
   * prend fin pour les deux dès que l'un raccroche. Sinon, direct de groupe
   * ouvert, que chacun rejoint ou quitte librement.
   */
  isDirect: boolean
  /** Nom de l'ami ou du groupe. */
  title: string
  currentUserId: string
  /** Vous êtes dans le direct (ou en train d'y entrer). */
  isInCall: boolean
  /** Scène plein écran ; sinon, mini-direct flottant au-dessus de la conversation. */
  isExpanded: boolean
  setIsExpanded: (expanded: boolean) => void
  /** Lance l'appel, y répond ou entre dans le direct, et ouvre la scène. */
  join: () => void
  /** Lance un appel éclair de `minutes` (il se terminera tout seul), et ouvre la scène. */
  startFlashCall: (minutes: number) => void
  /**
   * Vous êtes un invité, sans compte : l'appel est tout ce que vous voyez
   * (pas de conversation à laquelle revenir).
   */
  isGuest: boolean
  /**
   * Hôte d’un appel à plusieurs (adhoc) : peut faire sonner d’autres amis,
   * même sans conversation de groupe ni d’ami à laquelle revenir.
   */
  canInviteToCall: boolean
  /** Propriétaire ou administrateur dans un appel de groupe ; `null` sinon. */
  groupControls: GroupCallControls | null
}

const CallContext = createContext<CallContextValue | null>(null)

export function useCall() {
  const context = use(CallContext)
  if (!context) throw new Error("useCall doit être utilisé dans <CallProvider>")
  return context
}

interface CallProviderProps {
  /** La connexion qui porte la signalisation : celle du chat, ou celle d'un invité. */
  socket: CallSocket
  /** La conversation de l'appel (`conversationKey`) : on y retrouve l'appel en revenant. */
  callKey: string
  isDirect: boolean
  title: string
  currentUserId: string
  isGuest?: boolean
  /** Voir `canInviteToCall` du contexte. */
  canInviteToCall?: boolean
  groupControls?: GroupCallControls | null
  children: React.ReactNode
}

/**
 * L'appel de la conversation, pour toute la page (en-tête, scène, mini-appel).
 *
 * Une fois lancé, l'appel ne dépend plus de la page : la quitter le laisse
 * continuer (`activeCall`), et y revenir le reprend là où il en est.
 */
export function CallProvider({
  socket,
  callKey,
  isDirect,
  title,
  currentUserId,
  isGuest = false,
  canInviteToCall = false,
  groupControls = null,
  children,
}: CallProviderProps) {
  const pathname = usePathname()
  const [ownSession] = useState(() => new CallSession(socket))
  const [ownIsExpanded, setOwnIsExpanded] = useState(true)
  const { call: active } = useActiveCall()

  // L'appel de cette conversation, lancé ici ou depuis une page quittée depuis : on le reprend.
  const current = active?.key === callKey ? active : null
  const session = current?.session ?? ownSession
  const call = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getServerSnapshot)

  // La page se ferme : sa session s'arrête, sauf si elle porte l'appel en cours.
  useEffect(() => {
    ownSession.attach()
    return () => {
      if (!activeCall.holds(ownSession)) ownSession.dispose()
    }
  }, [ownSession])

  useEffect(() => activeCall.openPage(callKey), [callKey])

  // Le nom arrive parfois après l'entrée dans l'appel : le mini-appel global le reprend.
  useEffect(() => {
    if (current) activeCall.rename(current.session, title)
  }, [current, title])

  const isExpanded = current ? current.isExpanded : ownIsExpanded

  function setIsExpanded(expanded: boolean) {
    if (current) activeCall.setExpanded(expanded)
    else setOwnIsExpanded(expanded)
  }

  function enter(flashMinutes?: number) {
    // Déjà dans l'appel (repris d'une autre page) : on rouvre simplement la scène.
    if (current) return activeCall.setExpanded(true)

    setOwnIsExpanded(true)
    void ownSession.join(flashMinutes)
    // Entrée refusée d'emblée (retiré du direct) : rien ne commence.
    if (ownSession.getSnapshot().status === "idle") return
    activeCall.start(
      { session: ownSession, socket, key: callKey, title, isDirect, currentUserId, href: pathname },
      true
    )
  }

  return (
    <CallContext
      value={{
        call,
        session,
        isDirect,
        title,
        currentUserId,
        isInCall: call.status !== "idle",
        isExpanded,
        setIsExpanded,
        join: () => enter(),
        startFlashCall: enter,
        isGuest,
        canInviteToCall,
        groupControls,
      }}
    >
      {children}
    </CallContext>
  )
}
