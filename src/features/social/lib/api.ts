import { apiFetch } from "@/lib/api"
import type {
  ConversationRef,
  FriendsOverview,
  GroupInvitation,
  GroupPermissions,
  GroupPresentationInput,
  GroupSummary,
  Relation,
  FriendLink,
  FriendRequestInput,
  GroupSearchResult,
  GroupVisibility,
  JoinStatus,
  MuteDuration,
  NewGroupInput,
  ScheduleCallInput,
  SearchResult,
  UnreadConversation,
} from "../types"

/** Appels à l'API sociale (`sse/src/social`). */
export const socialApi = {
  searchUsers: (query: string, signal?: AbortSignal) =>
    apiFetch<SearchResult[]>(`/users/search?q=${encodeURIComponent(query)}`, { signal }),

  getFriends: () => apiFetch<FriendsOverview>("/friends"),

  /** Épingle la conversation en haut de l'accueil (`true`), ou la remet à sa place. */
  setPinned: (target: ConversationRef, pinned: boolean) =>
    apiFetch<void>(
      target.type === "direct"
        ? `/pins/friends/${encodeURIComponent(target.userId)}`
        : `/pins/groups/${encodeURIComponent(target.groupId)}`,
      { method: pinned ? "PUT" : "DELETE" }
    ),

  /** Messages pas encore vus, par conversation, y compris ceux reçus hors ligne. */
  getUnread: () => apiFetch<UnreadConversation[]>("/conversations/unread"),

  /**
   * Envoie une demande (tempo jusqu'à `expiresAt`, ISO 8601, avec un mot
   * écrit ou vocal), ou accepte celle reçue, à ses conditions.
   */
  addFriend: (userId: string, input: FriendRequestInput) =>
    apiFetch<FriendLink>(`/friends/${encodeURIComponent(userId)}`, {
      method: "POST",
      body: input,
    }),

  /** Retire un ami, refuse ou annule une demande. */
  removeFriend: (userId: string) =>
    apiFetch<{ relation: Relation }>(`/friends/${encodeURIComponent(userId)}`, { method: "DELETE" }),

  /** Bloque un ami : vous restez amis, mais plus rien ne passe entre vous. */
  blockFriend: (userId: string) =>
    apiFetch<void>(`/friends/${encodeURIComponent(userId)}/block`, { method: "POST" }),

  /** Débloque un ami : tout redevient possible entre vous. */
  unblockFriend: (userId: string) =>
    apiFetch<void>(`/friends/${encodeURIComponent(userId)}/block`, { method: "DELETE" }),

  /** Garde (`true`) votre lien tempo, ou vous ravisez : s'il l'a gardé aussi, vous restez amis. */
  setFriendKept: (userId: string, kept: boolean) =>
    apiFetch<void>(`/friends/${encodeURIComponent(userId)}/keep`, { method: kept ? "PUT" : "DELETE" }),

  /** Groupes publics dont le nom correspond. */
  searchGroups: (query: string, signal?: AbortSignal) =>
    apiFetch<GroupSearchResult[]>(`/public-groups?q=${encodeURIComponent(query)}`, { signal }),

  /** Demande à rejoindre un groupe public (déjà invité : on y entre aussitôt). */
  requestToJoinGroup: (groupId: string) =>
    apiFetch<{ status: JoinStatus }>(`${groupPath(groupId)}/join-request`, { method: "POST" }),

  cancelJoinRequest: (groupId: string) =>
    apiFetch<void>(`${groupPath(groupId)}/join-request`, { method: "DELETE" }),

  /** Propriétaire ou administrateur : il entre dans le groupe. */
  acceptJoinRequest: (groupId: string, userId: string) =>
    apiFetch<void>(`${groupPath(groupId)}/join-requests/${encodeURIComponent(userId)}/accept`, { method: "POST" }),

  /** Propriétaire ou administrateur : la demande disparaît, sans annonce. */
  declineJoinRequest: (groupId: string, userId: string) =>
    apiFetch<void>(`${groupPath(groupId)}/join-requests/${encodeURIComponent(userId)}`, { method: "DELETE" }),

  getGroups: () => apiFetch<GroupSummary[]>("/groups"),

  /** `expiresAt` (ISO 8601) : groupe éphémère, dissous tout seul à cette date. */
  createGroup: (input: NewGroupInput) =>
    apiFetch<GroupSummary>("/groups", { method: "POST", body: input }),

  getGroup: (groupId: string) => apiFetch<GroupSummary>(groupPath(groupId)),

  /** Propriétaire uniquement, comme les modifications ci-dessous (sauf mention contraire). */
  renameGroup: (groupId: string, name: string) =>
    apiFetch<GroupSummary>(groupPath(groupId), { method: "PATCH", body: { name } }),

  /** Remplace la présentation du groupe, ou la supprime (les deux à `null`) ; propriétaire. */
  setGroupDescription: (groupId: string, presentation: GroupPresentationInput) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/description`, { method: "PUT", body: presentation }),

  setGroupPhoto: (groupId: string, photo: Blob) => {
    const form = new FormData()
    form.append("photo", photo, "photo.jpg")
    return apiFetch<GroupSummary>(`${groupPath(groupId)}/photo`, { method: "PUT", body: form })
  },

  removeGroupPhoto: (groupId: string) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/photo`, { method: "DELETE" }),

  /** Public (trouvable, on peut demander à le rejoindre) ou privé (sur invitation). */
  setGroupVisibility: (groupId: string, visibility: GroupVisibility) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/visibility`, { method: "PUT", body: { visibility } }),

  /** Verrouille (`true`) ou déverrouille le groupe (propriétaire). */
  setGroupLocked: (groupId: string, locked: boolean) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/lock`, { method: "PUT", body: { locked } }),

  /** Nouvelle date de dissolution (ISO 8601), ou `null` pour garder le groupe (propriétaire). */
  setGroupMute: (groupId: string, duration: MuteDuration | null) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/mute`, { method: "PUT", body: { duration } }),

  setGroupLifetime: (groupId: string, expiresAt: string | null) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/lifetime`, { method: "PUT", body: { expiresAt } }),

  /** Prévoit (ou reprogramme) un appel du groupe, avec son sujet et ses détails : il sonnera chez tous à l'heure. */
  scheduleGroupCall: (groupId: string, input: ScheduleCallInput) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/scheduled-call`, { method: "PUT", body: input }),

  /** Annule l'appel prévu (son auteur, le propriétaire ou un administrateur). */
  cancelScheduledGroupCall: (groupId: string) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/scheduled-call`, { method: "DELETE" }),

  /** Ce que tous les simples membres peuvent faire. */
  setGroupPermissions: (groupId: string, permissions: GroupPermissions) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/permissions`, { method: "PUT", body: permissions }),

  /** Propriétaire ou administrateur : les personnes invitées (amies ou non) rejoignent en acceptant. */
  inviteToGroup: (groupId: string, memberIds: string[]) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/invitations`, { method: "POST", body: { memberIds } }),

  /** Propriétaire ou administrateur. */
  cancelGroupInvitation: (groupId: string, userId: string) =>
    apiFetch<void>(`${groupPath(groupId)}/invitations/${encodeURIComponent(userId)}`, { method: "DELETE" }),

  /** Mes invitations à rejoindre un groupe, en attente de ma réponse. */
  getGroupInvitations: () => apiFetch<GroupInvitation[]>("/group-invitations"),

  acceptGroupInvitation: (invitationId: string) =>
    apiFetch<GroupSummary>(`${invitationPath(invitationId)}/accept`, { method: "POST" }),

  declineGroupInvitation: (invitationId: string) =>
    apiFetch<void>(`${invitationPath(invitationId)}/decline`, { method: "POST" }),

  removeGroupMember: (groupId: string, userId: string) =>
    apiFetch<void>(`${groupPath(groupId)}/members/${encodeURIComponent(userId)}`, { method: "DELETE" }),

  /** Nomme ou destitue un administrateur, ou règle les restrictions d'un membre. */
  updateGroupMember: (
    groupId: string,
    userId: string,
    update: { role: "admin" | "member" } | { permissions: GroupPermissions }
  ) =>
    apiFetch<GroupSummary>(`${groupPath(groupId)}/members/${encodeURIComponent(userId)}`, {
      method: "PATCH",
      body: update,
    }),

  /** Tout membre ; le propriétaire désigne son successeur (`successorId`) s'il reste quelqu'un. */
  leaveGroup: (groupId: string, successorId?: string) =>
    apiFetch<void>(`${groupPath(groupId)}/leave`, { method: "POST", body: { successorId } }),
  /** Supprime le groupe pour tous (propriétaire), qui en recopie le nom pour confirmer. */
  deleteGroup: (groupId: string, confirmName: string) =>
    apiFetch<void>(groupPath(groupId), { method: "DELETE", body: { confirmName } }),
}

function groupPath(groupId: string) {
  return `/groups/${encodeURIComponent(groupId)}`
}

function invitationPath(invitationId: string) {
  return `/group-invitations/${encodeURIComponent(invitationId)}`
}
