"use client"

import { createContext, use, useEffect, useEffectEvent, useState, useSyncExternalStore } from "react"
import { useIsInAnyCall } from "@/features/call/hooks/use-active-call"
import { useVoicePlayback } from "@/features/chat/components/voice-playback"
import type { ChatSocket } from "@/features/chat/lib/socket"
import type { ChatMessage, ChatUser } from "@/features/chat/types"
import { TogetherSession } from "../lib/together-session"
import type { TogetherSnapshot } from "../types"

interface TogetherContextValue extends TogetherSnapshot {
  session: TogetherSession
  currentUserId: string
  /** Les autres participants qui ont la conversation ouverte : ceux qui écouteraient avec vous. */
  audience: ChatUser[]
  /** Le message du vocal écouté ensemble, s'il est dans la conversation. */
  message: ChatMessage | null
  /**
   * Un vocal scellé peut être lancé maintenant : quelqu'un d'autre est là,
   * aucune écoute n'est en cours, pas d'appel.
   */
  isAvailable: boolean
  /**
   * On pilote l'écoute en cours pour tous (pause, reprise, arrêt) : on l'a
   * lancée, ou on modère le groupe. Le serveur revérifie.
   */
  canControl: boolean
  /** Le vocal a été entendu ensemble presque en entier : il compte comme écouté. */
  acknowledgeHeard: (message: ChatMessage) => void
}

const TogetherContext = createContext<TogetherContextValue | null>(null)

/** L'écoute ensemble de la conversation ; `null` hors d'un groupe ouvert. */
export function useTogether() {
  return use(TogetherContext)
}

interface TogetherProviderProps extends ActiveTogetherProps {
  /** Faux hors d'un groupe : l'écoute ensemble n'existe pas, `useTogether()` vaut `null`. */
  enabled: boolean
}

/**
 * Écouter ensemble, dans un groupe (en appel, où que ce soit, on quitte
 * l'écoute, qu'on peut rejoindre ensuite) : à placer dans `VoicePlaybackProvider`
 * (une seule voix à la fois : l'écoute met en pause le vocal en cours, et
 * lancer un autre vocal fait quitter l'écoute).
 */
export function TogetherProvider({ enabled, ...props }: TogetherProviderProps) {
  return enabled ? <ActiveTogetherProvider {...props} /> : props.children
}

interface ActiveTogetherProps {
  /** La connexion du chat, qui porte aussi l'écoute ensemble. */
  socket: ChatSocket
  currentUser: ChatUser
  messages: ChatMessage[]
  /** Qui a la conversation ouverte (vous compris). */
  onlineUsers: ChatUser[]
  /** Propriétaire ou administrateur du groupe : il peut arrêter n'importe quelle écoute. */
  canModerate: boolean
  onListenProgress: (messageId: string, percent: number) => void
  onListened: (message: ChatMessage) => void
  children: React.ReactNode
}

function ActiveTogetherProvider({
  socket,
  currentUser,
  messages,
  onlineUsers,
  canModerate,
  onListenProgress,
  onListened,
  children,
}: ActiveTogetherProps) {
  const [session] = useState(() => new TogetherSession(socket, currentUser))
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getServerSnapshot)
  // En appel, où que ce soit : les voix se mêleraient.
  const isInCall = useIsInAnyCall()
  const playback = useVoicePlayback()

  useEffect(() => session.attach(), [session])

  const isListening = snapshot.listening !== null && snapshot.isJoined

  // En appel, les voix se mêleraient : on quitte l'écoute (elle reste à rejoindre).
  useEffect(() => {
    if (isInCall && isListening) session.leave()
  }, [session, isInCall, isListening])

  // L'écoute commence : le vocal en cours de lecture se met en pause.
  const pauseConversation = useEffectEvent(() => {
    if (playback.nowPlaying?.isPlaying) playback.toggleNowPlaying()
  })
  useEffect(() => {
    if (isListening) pauseConversation()
  }, [isListening])

  // Un autre vocal lancé pendant l'écoute : on la quitte (une seule voix à la fois).
  const isConversationPlaying = playback.nowPlaying?.isPlaying ?? false
  const leaveForConversation = useEffectEvent(() => {
    if (session.getSnapshot().isJoined) session.leave()
  })
  useEffect(() => {
    if (isConversationPlaying) leaveForConversation()
  }, [isConversationPlaying])

  const audience = onlineUsers.filter((user) => user.id !== currentUser.id)
  const isAvailable = audience.length > 0 && snapshot.listening === null && !isInCall
  const message = snapshot.listening
    ? (messages.find((item) => item.id === snapshot.listening?.messageId) ?? null)
    : null

  return (
    <TogetherContext
      value={{
        ...snapshot,
        session,
        currentUserId: currentUser.id,
        audience,
        message,
        isAvailable,
        canControl: snapshot.listening !== null && (snapshot.listening.by.id === currentUser.id || canModerate),
        acknowledgeHeard: (heard) => {
          if (heard.author.id === currentUser.id) return
          onListenProgress(heard.id, 100)
          onListened(heard)
        },
      }}
    >
      {children}
    </TogetherContext>
  )
}
