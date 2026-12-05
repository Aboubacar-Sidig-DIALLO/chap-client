import {
  BeachIcon,
  Calendar03Icon,
  Calendar04Icon,
  Calendar05Icon,
  Clock01Icon,
  Infinity01Icon,
  PartyPopperIcon,
} from "@hugeicons/core-free-icons"
import type { IconSvgElement } from "@hugeicons/react"
import type { FriendshipLifetimeChoiceId } from "../lib/group-lifetime"

/**
 * Le symbole de chaque durée de groupe, partout où on la choisit : sans fin,
 * la soirée, une journée, le week-end, ou une date au calendrier.
 */
export const LIFETIME_ICONS: Record<FriendshipLifetimeChoiceId | "forever" | "custom", IconSvgElement> = {
  forever: Infinity01Icon,
  tonight: PartyPopperIcon,
  day: Clock01Icon,
  weekend: BeachIcon,
  week: Calendar03Icon,
  month: Calendar05Icon,
  custom: Calendar04Icon,
}
