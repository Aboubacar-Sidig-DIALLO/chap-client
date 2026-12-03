import { Calendar03Icon, Clock01Icon, Infinity01Icon, NotificationOff02Icon } from "@hugeicons/core-free-icons"
import type { IconSvgElement } from "@hugeicons/react"
import type { MuteDuration } from "../types"

/**
 * Le symbole d'un groupe en sourdine, partout où il paraît : une cloche
 * barrée. Distincte de la cloche endormie du mode calme, qui fait taire
 * toute l'application.
 */
export const MUTED_ICON = NotificationOff02Icon

/** Le symbole de chaque durée de sourdine. */
export const MUTE_DURATION_ICONS: Record<MuteDuration, IconSvgElement> = {
  "8h": Clock01Icon,
  "1w": Calendar03Icon,
  forever: Infinity01Icon,
}
