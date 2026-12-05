import { io, type Socket } from "socket.io-client"
import type { CallClientEvents, CallServerEvents } from "@/features/call/lib/call-socket"
import { apiFetch } from "@/lib/api"
import { API_URL } from "@/lib/config"
import type { CallInvitePreview, StartedAdhocCall } from "../types"
import { CALL_INVITEES_NAMESPACE } from "./config"

/** Appels à l'API des invitations d'appel entre amis. */
export const callInviteesApi = {
  /** Aperçu : qui invite, avec qui, combien de personnes déjà là. */
  preview: (token: string) =>
    apiFetch<CallInvitePreview>(`/call-invites/${encodeURIComponent(token)}`),

  /**
   * Lance un appel à plusieurs amis d’un coup, sans groupe ni conversation.
   * Renvoie le jeton de l’hôte ; les amis sonnent chacun de leur côté.
   */
  startAdhoc: (friendIds: string[]) =>
    apiFetch<StartedAdhocCall>("/call-invites/adhoc", {
      method: "POST",
      body: { friendIds },
    }),
}

export type CallInviteeSocket = Socket<CallServerEvents, CallClientEvents>

/**
 * Connexion de l'invité à l'appel : session (cookie) + jeton d'invitation.
 * Pas d'accès à la conversation privée des deux interlocuteurs.
 */
export function createCallInviteeSocket(token: string): CallInviteeSocket {
  return io(`${API_URL}${CALL_INVITEES_NAMESPACE}`, {
    autoConnect: false,
    forceNew: true,
    withCredentials: true,
    auth: { token },
  })
}
