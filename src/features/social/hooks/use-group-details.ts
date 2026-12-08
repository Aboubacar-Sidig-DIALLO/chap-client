"use client"

import { useRef, useState } from "react"
import { ApiError } from "@/lib/api"
import { socialApi } from "../lib/api"
import { invitableFriends } from "../lib/invitations"
import type {
  GroupPermissions,
  GroupPresentationInput,
  GroupSummary,
  GroupVisibility,
  MuteDuration,
  PublicUser,
  ScheduleCallInput,
} from "../types"
import { useSocialEvents } from "./use-social-events"

/** `missing` : le groupe n'existe plus, ou vous n'en faites plus partie. */
export type GroupDetailsStatus = "loading" | "ready" | "missing" | "error"

/**
 * Un groupe et vos amis (pour en ajouter), chargés à l'ouverture de sa fiche
 * et tenus à jour en temps réel tant qu'elle est ouverte. Les actions lèvent
 * leur erreur : la fiche l'affiche sur place.
 *
 * Le serveur vérifie chaque droit ; l'interface ne fait que masquer ce que
 * l'utilisateur ne peut pas faire.
 */
export function useGroupDetails(groupId: string) {
  const [group, setGroup] = useState<GroupSummary | null>(null)
  const [friends, setFriends] = useState<PublicUser[]>([])
  const [status, setStatus] = useState<GroupDetailsStatus>("loading")
  /** Numéro du dernier chargement lancé : une réponse dépassée est ignorée. */
  const latestLoadRef = useRef(0)

  async function reload() {
    const load = ++latestLoadRef.current
    try {
      const [nextGroup, overview] = await Promise.all([socialApi.getGroup(groupId), socialApi.getFriends()])
      if (load !== latestLoadRef.current) return
      setGroup(nextGroup)
      setFriends(invitableFriends(overview.friends))
      setStatus("ready")
    } catch (error) {
      if (load !== latestLoadRef.current) return
      setStatus(error instanceof ApiError && error.status === 404 ? "missing" : "error")
    }
  }

  // Chargé à la connexion, puis à chaque changement (nom, photo, membres, amis).
  useSocialEvents({ onConnect: () => void reload(), onChange: () => void reload() })

  /** Applique la réponse du serveur, qui fait foi. */
  async function apply(request: Promise<GroupSummary>) {
    setGroup(await request)
  }

  return {
    group,
    friends,
    status,
    reload,
    rename: (name: string) => apply(socialApi.renameGroup(groupId, name)),
    /** Remplace la présentation du groupe, ou la supprime (les deux à `null`). */
    setDescription: (presentation: GroupPresentationInput) =>
      apply(socialApi.setGroupDescription(groupId, presentation)),
    setPhoto: (photo: Blob) => apply(socialApi.setGroupPhoto(groupId, photo)),
    removePhoto: () => apply(socialApi.removeGroupPhoto(groupId)),
    setPermissions: (permissions: GroupPermissions) => apply(socialApi.setGroupPermissions(groupId, permissions)),
    setVisibility: (visibility: GroupVisibility) => apply(socialApi.setGroupVisibility(groupId, visibility)),
    setLocked: (locked: boolean) => apply(socialApi.setGroupLocked(groupId, locked)),
    /** Met le groupe en sourdine pour vous seul, ou la lève (`null`). */
    setMute: (duration: MuteDuration | null) => apply(socialApi.setGroupMute(groupId, duration)),
    /**
     * Épingle le groupe en haut de votre accueil (`true`), ou le remet à sa
     * place. Pour vous seul ; l'accueil suit en temps réel.
     */
    setPinned: async (pinned: boolean) => {
      await socialApi.setPinned({ type: "group", groupId }, pinned)
      setGroup((current) => current && { ...current, pinnedAt: pinned ? new Date().toISOString() : null })
    },
    /** Nouvelle date de dissolution, ou `null` pour garder le groupe. */
    setLifetime: (expiresAt: Date | null) =>
      apply(socialApi.setGroupLifetime(groupId, expiresAt?.toISOString() ?? null)),
    /** Prévoit (ou reprogramme) l'appel du groupe, avec son sujet et ses détails. */
    scheduleCall: (input: ScheduleCallInput) => apply(socialApi.scheduleGroupCall(groupId, input)),
    cancelScheduledCall: () => apply(socialApi.cancelScheduledGroupCall(groupId)),
    acceptJoinRequest: async (userId: string) => {
      await socialApi.acceptJoinRequest(groupId, userId)
      await reload()
    },
    declineJoinRequest: async (userId: string) => {
      await socialApi.declineJoinRequest(groupId, userId)
      setGroup(
        (current) =>
          current && { ...current, joinRequests: current.joinRequests.filter((request) => request.user.id !== userId) }
      )
    },
    invite: (memberIds: string[]) => apply(socialApi.inviteToGroup(groupId, memberIds)),
    cancelInvitation: async (userId: string) => {
      await socialApi.cancelGroupInvitation(groupId, userId)
      setGroup(
        (current) =>
          current && {
            ...current,
            pendingInvitations: current.pendingInvitations.filter((invitation) => invitation.user.id !== userId),
          }
      )
    },
    setMemberRole: (userId: string, role: "admin" | "member") =>
      apply(socialApi.updateGroupMember(groupId, userId, { role })),
    setMemberPermissions: (userId: string, permissions: GroupPermissions) =>
      apply(socialApi.updateGroupMember(groupId, userId, { permissions })),
    removeMember: async (userId: string) => {
      await socialApi.removeGroupMember(groupId, userId)
      setGroup((current) => current && { ...current, members: current.members.filter((member) => member.id !== userId) })
    },
    leave: (successorId?: string) => socialApi.leaveGroup(groupId, successorId),
    remove: (confirmName: string) => socialApi.deleteGroup(groupId, confirmName),
  }
}
