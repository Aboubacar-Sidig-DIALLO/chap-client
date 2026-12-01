import { BeachIcon, Calendar04Icon, Clock01Icon, Infinity01Icon, PartyPopperIcon } from "@hugeicons/core-free-icons"
import type { IconSvgElement } from "@hugeicons/react"
import type { LifetimeChoiceId } from "../lib/group-lifetime"

/**
 * Le symbole de chaque durée de groupe, partout où on la choisit : sans fin,
 * la soirée, une journée, le week-end, ou une date au calendrier.
 */
export const LIFETIME_ICONS: Record<LifetimeChoiceId | "forever" | "custom", IconSvgElement> = {
  forever: Infinity01Icon,
  tonight: PartyPopperIcon,
  day: Clock01Icon,
  weekend: BeachIcon,
  custom: Calendar04Icon,
}
