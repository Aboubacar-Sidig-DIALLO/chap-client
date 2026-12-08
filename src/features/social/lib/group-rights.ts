import { BubbleChatIcon, HeadsetIcon, Mic01Icon } from "@hugeicons/core-free-icons"
import type { IconSvgElement } from "@hugeicons/react"
import type { ConversationRights, GroupAction, GroupRole, GroupSummary, Restriction } from "../types"

/**
 * Droits dans un groupe, côté interface : de quoi montrer ou masquer une
 * action. Le serveur les vérifie de son côté à chaque fois
 * (`sse/src/social/group-rights.ts`).
 */

/** Les actions que le propriétaire peut restreindre, dans l'ordre d'affichage. */
export const GROUP_ACTIONS: { action: GroupAction; label: string; icon: IconSvgElement }[] = [
  { action: "write", label: "Écrire des messages", icon: BubbleChatIcon },
  { action: "voice", label: "Envoyer des vocaux", icon: Mic01Icon },
  { action: "call", label: "Lancer un appel", icon: HeadsetIcon },
]

/** Le rôle de `userId` dans le groupe ; `null` s'il n'en fait pas partie. */
export function roleIn(group: GroupSummary, userId: string): GroupRole | null {
  return group.members.find((member) => member.id === userId)?.role ?? null
}

const GROUP_RANK: Record<GroupRole, number> = { member: 0, admin: 1, owner: 2 }

/**
 * `actor` peut-il supprimer le message d'un autre, dont l'auteur a le rôle
 * `author` ? Seulement s'il modère, et sur plus bas que lui : un
 * administrateur ne supprime ni les messages du propriétaire, ni ceux d'un
 * autre administrateur.
 */
export function canModerateMessage(actor: GroupRole | null | undefined, author: GroupRole) {
  return (actor === "owner" || actor === "admin") && GROUP_RANK[actor] > GROUP_RANK[author]
}

/** Ajouter des membres : le propriétaire et ses administrateurs. */
export function canAddMembers(role: GroupRole | null) {
  return role === "owner" || role === "admin"
}

/**
 * Lancer (ou prévoir) un appel : le propriétaire et ses administrateurs
 * toujours ; un simple membre si ni le groupe ni ses restrictions ne le lui
 * interdisent. Personne tant que le groupe est verrouillé.
 */
export function canStartCall(group: GroupSummary, userId: string) {
  const member = group.members.find((item) => item.id === userId)
  if (!member || group.lockedAt) return false
  if (member.role !== "member") return true
  return group.permissions.call && member.permissions.call
}

/** Annuler l'appel prévu : son auteur, le propriétaire ou un administrateur. */
export function canCancelScheduledCall(group: GroupSummary, userId: string) {
  const role = roleIn(group, userId)
  return role === "owner" || role === "admin" || group.scheduledCall?.by?.id === userId
}

export const ROLE_LABELS: Record<Exclude<GroupRole, "member">, string> = {
  owner: "Propriétaire",
  admin: "Admin",
}

/** Entre amis (ou en attendant le serveur) : rien n'est restreint. */
export const FULL_RIGHTS: ConversationRights = {
  moderate: false,
  restrictions: { write: null, voice: null, call: null },
}

const GROUP_LOCKED = "Ce groupe est verrouillé par son propriétaire pour le moment"

const RESTRICTION_NOTICES: Record<GroupAction, Record<Restriction, string>> = {
  write: {
    group: "Seuls les administrateurs peuvent écrire dans ce groupe",
    personal: "Vous ne pouvez plus écrire dans ce groupe",
    blocking: "Vous avez bloqué cette personne",
    blocked: "Vous ne pouvez pas écrire à cette personne pour le moment",
    locked: GROUP_LOCKED,
  },
  voice: {
    group: "Seuls les administrateurs peuvent envoyer des vocaux",
    personal: "Vous ne pouvez plus envoyer de vocaux dans ce groupe",
    blocking: "Vous avez bloqué cette personne",
    blocked: "Vous ne pouvez pas envoyer de vocal à cette personne pour le moment",
    locked: GROUP_LOCKED,
  },
  call: {
    group: "Seuls les administrateurs peuvent lancer un appel",
    personal: "Vous ne pouvez plus lancer d'appel dans ce groupe",
    blocking: "Vous avez bloqué cette personne : débloquez-la pour l'appeler",
    blocked: "Vous ne pouvez pas appeler cette personne pour le moment",
    locked: GROUP_LOCKED,
  },
}

/** Plus rien ne passe, pas même une réaction : amis bloqués, ou groupe verrouillé. */
export function isCutOff(rights: ConversationRights) {
  const restriction = rights.restrictions.write
  return restriction === "blocking" || restriction === "blocked" || restriction === "locked"
}

/** Pourquoi l'action est indisponible, en clair ; `null` si elle est permise. */
export function restrictionNotice(rights: ConversationRights, action: GroupAction): string | null {
  const restriction = rights.restrictions[action]
  return restriction ? RESTRICTION_NOTICES[action][restriction] : null
}

/**
 * Supprimer un groupe se fait en connaissance de cause : son propriétaire
 * en recopie le nom. Ni la casse, ni les espaces en trop, ni la forme des
 * accents (claviers mobiles) ne comptent ; les lettres, si. Le serveur
 * applique la même règle (`sse/src/social/group-rights.ts`).
 */
export function confirmsGroupName(typed: string, groupName: string) {
  const normalize = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("fr")
  return normalize(groupName) !== "" && normalize(typed) === normalize(groupName)
}
