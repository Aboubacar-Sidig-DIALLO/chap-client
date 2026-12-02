import type { ConnectedDevice } from "@/features/auth/lib/devices-client"
import type { TrustedDevice } from "@/features/auth/lib/known-device-client"

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY

function isYesterday(time: number, now: number) {
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  return new Date(time).toDateString() === yesterday.toDateString()
}

/**
 * Quand l'appareil a servi pour la dernière fois : « à l'instant »,
 * « il y a 2 min », « il y a 3 h », « hier », « il y a 4 j », puis
 * « le 12 nov. » au-delà d'une semaine.
 */
export function formatLastActive(lastActiveAt: string, now: number): string {
  const time = Date.parse(lastActiveAt)
  const elapsed = Math.max(0, now - time)
  if (elapsed < MINUTE) return "à l'instant"
  if (elapsed < HOUR) return `il y a ${Math.floor(elapsed / MINUTE)} min`
  if (elapsed < DAY) return `il y a ${Math.floor(elapsed / HOUR)} h`
  if (isYesterday(time, now)) return "hier"
  if (elapsed < WEEK) return `il y a ${Math.floor(elapsed / DAY)} j`

  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear()
  const date = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(time)
  return `le ${date}`
}

/**
 * « Paris · il y a 2 min », « en ligne » (sous le nom de l'appareil). Celui-ci
 * est en ligne par définition : sa pastille « Cet appareil » le dit déjà.
 */
export function describeActivity(device: ConnectedDevice, now: number) {
  const status =
    device.isCurrent || device.isOnline ? "en ligne" : formatLastActive(device.lastActiveAt, now)
  return [device.location, status].filter(Boolean).join(" · ")
}

const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" })

/**
 * Sous le nom d'un appareil de confiance : « Paris · utilisé hier · jusqu'au
 * 2 mars ». Celui-ci sert en ce moment : « utilisé à l'instant » ne dirait rien.
 */
export function describeTrust(device: TrustedDevice, now: number) {
  const usage = device.isCurrent ? null : `utilisé ${formatLastActive(device.lastUsedAt, now)}`
  return [device.location, usage, `jusqu'au ${shortDate.format(new Date(device.expiresAt))}`]
    .filter(Boolean)
    .join(" · ")
}
