"use client"

import { SessionGate } from "@/features/auth/components/session-gate"
import { refreshSession } from "@/features/auth/lib/session-signal"
import type { ConversationRef } from "../types"
import { ChatRoom } from "./chat-room"

/**
 * Une conversation (ami ou groupe), réservée aux utilisateurs connectés ;
 * l'identité vient de la session.
 */
interface ChatAppProps {
  conversation: ConversationRef
  /** Rejoindre l'appel en cours dès l'ouverture (voir `ChatRoom`). */
  autoJoinCall?: boolean
  onAutoJoinHandled?: () => void
}

export function ChatApp({ conversation, autoJoinCall, onAutoJoinHandled }: ChatAppProps) {
  return (
    <SessionGate>
      {({ id, name, image }) => (
        // `key` : nouvelle connexion et état vierge si l'utilisateur change.
        // Session refusée ou fermée par le serveur : on la relit ; si elle n'existe
        // plus, `SessionGate` renvoie à la connexion.
        <ChatRoom
          key={id}
          currentUser={{ id, name, avatarUrl: image ?? undefined }}
          conversation={conversation}
          onSessionExpired={refreshSession}
          autoJoinCall={autoJoinCall}
          onAutoJoinHandled={onAutoJoinHandled}
        />
      )}
    </SessionGate>
  )
}
