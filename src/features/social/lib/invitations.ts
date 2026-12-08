const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY

/** « à l'instant », « il y a 5 min / 3 h / 2 j », puis « le 12 nov. » au-delà d'une semaine. */
export function formatInvitedAgo(isoDate: string, now: number): string {
  const sentAt = Date.parse(isoDate)
  const elapsed = Math.max(0, now - sentAt)
  if (elapsed < MINUTE) return "à l'instant"
  if (elapsed < HOUR) return `il y a ${Math.floor(elapsed / MINUTE)} min`
  if (elapsed < DAY) return `il y a ${Math.floor(elapsed / HOUR)} h`
  if (elapsed < WEEK) return `il y a ${Math.floor(elapsed / DAY)} j`
  const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(sentAt)
  return `le ${date}`
}

/** « 1 membre », « 4 membres ». */
export function formatMemberCount(count: number): string {
  return `${count} membre${count > 1 ? "s" : ""}`
}

/** Le prénom, pour les libellés courts (« Léa vous invite »). */
export function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name
}

/**
 * Les amis qu'on peut inviter dans un groupe : pas ceux avec qui un blocage
 * existe (par vous ou par eux). Le serveur le refuserait de toute façon : un
 * blocage tient aussi dans les groupes.
 */
export function invitableFriends<T extends { blocking: unknown }>(friends: T[]): T[] {
  return friends.filter((friend) => friend.blocking === null)
}
