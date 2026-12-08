import type { ChatUser } from "@/features/chat/types"
import type { CallSnapshot } from "./call-session"
import type { CallManagerRole, CallParticipant, CallRole } from "../types"

/** « Léa », ou « Paul (invité) » pour une personne extérieure au groupe. */
export function participantName(user: ChatUser) {
  return user.isGuest ? `${user.name} (invité)` : user.name
}

/**
 * Départ du chronomètre. Direct de groupe : l'arrivée du premier participant
 * encore présent. Appel entre amis : la réponse (`null` tant que ça sonne).
 */
export function getLiveSince(participants: CallParticipant[], isDirect: boolean): string | null {
  if (participants.length === 0 || (isDirect && participants.length < 2)) return null
  const joinedAt = participants.map((participant) => participant.joinedAt).sort()
  return isDirect ? joinedAt[joinedAt.length - 1] : joinedAt[0]
}

/**
 * Les personnes dans le direct, hors vous, chacune une fois : on peut y être
 * depuis son téléphone et son ordinateur (une connexion chacun). Même compte
 * que le serveur pour l'arrivée micro coupé (`sse/src/call/call.service.ts`).
 */
export function otherPeopleInCall(participants: CallParticipant[], userId: string): ChatUser[] {
  const people = new Map<string, ChatUser>()
  for (const { user } of participants) {
    if (user.id !== userId && !people.has(user.id)) people.set(user.id, user)
  }
  return [...people.values()]
}

/** Appel entre amis lancé, en attente de la réponse de l'autre. */
export function isRinging(participants: CallParticipant[], isDirect: boolean) {
  return isDirect && participants.length === 1
}

/** Vous d'abord, puis les autres par ordre d'arrivée. */
export function orderParticipants(participants: CallParticipant[], selfId: string | null) {
  return [...participants].sort((a, b) => {
    if (a.peerId === selfId) return -1
    if (b.peerId === selfId) return 1
    return a.joinedAt.localeCompare(b.joinedAt)
  })
}

/** Des orbes plus petits à mesure que le direct se remplit (diamètre en px). */
export function getOrbSize(count: number) {
  if (count <= 2) return 136
  if (count <= 4) return 112
  return 88
}

/** Le flux à afficher pour un participant : votre caméra, ou ce qu'il envoie. */
export function getParticipantStream(call: CallSnapshot, peerId: string) {
  return peerId === call.selfId ? call.cameraStream : (call.remoteStreams.get(peerId) ?? null)
}

/*
 * Qui gère le direct : propriétaire, puis administrateurs, puis hôte. Mêmes
 * règles que le serveur (`sse/src/social/group-rights.ts`), qui les revérifie
 * à chaque fois : ici, elles ne servent qu'à montrer les bonnes actions.
 */

const CALL_RANK: Record<CallRole, number> = { guest: 0, member: 1, host: 2, admin: 3, owner: 4 }

export function managesCall(role: CallRole | undefined): role is CallManagerRole {
  return role === "owner" || role === "admin" || role === "host"
}

/**
 * Le rôle qui donne la main sur le direct à `userId`, selon qui y est :
 * l'hôte ne le gère qu'en l'absence du propriétaire et des administrateurs.
 */
export function callAuthorityOf(participants: CallParticipant[], userId: string | undefined): CallRole | undefined {
  const role = participants.find((participant) => participant.user.id === userId)?.role
  if (role !== "host") return role
  const managerIsHere = participants.some((participant) => participant.role === "owner" || participant.role === "admin")
  return managerIsHere ? "member" : role
}

/** `actor` peut-il couper le micro de `target` ou le retirer ? Jamais sur plus haut ou égal. */
export function canModerateCall(actor: CallRole | undefined, target: CallRole) {
  return managesCall(actor) && CALL_RANK[actor] > CALL_RANK[target]
}

/**
 * `actor` peut-il défaire ce qu'a décidé `author` (micro bloqué, tour de
 * parole) ? Pas s'il est moins haut. Auteur parti : on ne connaît plus son
 * rôle, on laisse faire (le serveur tranche).
 */
export function canOverrule(actor: CallRole | undefined, author: CallRole | undefined) {
  return managesCall(actor) && (author === undefined || CALL_RANK[actor] >= CALL_RANK[author])
}

/** Le rôle actuel de `user` dans le direct, s'il y est encore. */
export function roleInCall(participants: CallParticipant[], user: ChatUser): CallRole | undefined {
  return participants.find((participant) => participant.user.id === user.id)?.role
}

/** Pourquoi la touche micro ne répond pas : un libellé court, et une phrase. */
export interface MicRestriction {
  label: string
  explanation: string
}

/**
 * Votre micro est coupé et vous ne pouvez pas le rallumer : coupé par qui
 * gère le direct, ou ce n'est pas votre tour de parole.
 * `null` : la touche est à vous.
 */
export function micRestriction(call: CallSnapshot, userId: string): MicRestriction | null {
  if (!call.isMuted) return null
  if (call.micLockedBy) {
    return {
      label: "Micro bloqué",
      explanation: `${call.micLockedBy.name} a coupé votre micro : seul qui gère le direct peut le réactiver`,
    }
  }
  if (call.floor && call.floor.speakerId !== userId) {
    return {
      label: "Pas votre tour",
      explanation: "Tour de parole : demandez la parole pour parler",
    }
  }
  return null
}

/** Où en est `userId` au tour de parole : il parle, il attend (rang 1, 2…), ou rien. */
export type FloorStatus = { kind: "speaking" } | { kind: "waiting"; position: number } | null

export function floorStatusOf(call: CallSnapshot, userId: string): FloorStatus {
  if (!call.floor) return null
  if (call.floor.speakerId === userId) return { kind: "speaking" }
  const index = call.floor.queue.indexOf(userId)
  return index === -1 ? null : { kind: "waiting", position: index + 1 }
}
