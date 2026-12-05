import { ROUTES } from "@/features/auth/lib/routes"
import { apiFetch } from "@/lib/api"
import type { CreatedInvite, InviteAcceptance, InvitePreview, InviteTarget, InviteVoice } from "../types"

const invitePath = (token: string) => `/invites/${encodeURIComponent(token)}`

/** Appels à l'API des invitations (`sse/src/invites`). */
export const invitesApi = {
  /**
   * L'invitation en cours vers `target` (la même tant qu'elle vaut), ou une
   * nouvelle avec `renew`. `friendshipExpiresAt` (ISO 8601) : amis tempo
   * jusqu'à cette date ; une autre durée donne un autre lien.
   */
  create: (target: InviteTarget, renew = false, friendshipExpiresAt: string | null = null) =>
    apiFetch<CreatedInvite>("/invites", { method: "POST", body: { target, renew, friendshipExpiresAt } }),

  get: (token: string) => apiFetch<InvitePreview>(invitePath(token)),

  accept: (token: string) => apiFetch<InviteAcceptance>(`${invitePath(token)}/accept`, { method: "POST" }),

  /**
   * Le mot vocal de ses invitations vers `target` : un vocal déjà envoyé
   * (`uploadAttachment`), ou `null` pour le retirer.
   */
  setVoice: (target: InviteTarget, attachmentId: string | null) =>
    apiFetch<{ voice: InviteVoice | null }>("/invites/voice", { method: "PUT", body: { target, attachmentId } }),

  /** Désactive son invitation avant l'heure. */
  revoke: (token: string) => apiFetch<void>(invitePath(token), { method: "DELETE" }),
}

/** Le lien complet à partager (ou à mettre dans le QR code). */
export function inviteUrl(token: string) {
  return `${window.location.origin}${ROUTES.invite(token)}`
}

/** La conversation qu'ouvre une invitation acceptée. */
export function acceptanceHref(acceptance: InviteAcceptance) {
  return acceptance.type === "direct" ? ROUTES.friend(acceptance.userId) : ROUTES.group(acceptance.groupId)
}
