import {
  FlashIcon,
  PodcastIcon,
  UserBlock01Icon,
  UserUnlock01Icon,
} from "@hugeicons/core-free-icons"
import type { IconSvgElement } from "@hugeicons/react"
import { roundTableRestriction } from "@/features/round-table/components/start-round-table"
import { ROUND_TABLE_ICON } from "@/features/round-table/lib/round-table"

/** La feuille ouverte depuis les actions, une à la fois. */
export type OpenSheet = "flash-call" | "podcast" | "round-table" | "block" | null

export interface ConversationActionItem {
  id: Exclude<OpenSheet, null> | "unblock"
  icon: IconSvgElement
  label: string
  /** Ce que fait l'action, en une ligne ; ou pourquoi elle est indisponible. */
  description: string
  isDisabled?: boolean
  /** L'action est en cours (ex. l'épisode du podcast). */
  isActive?: boolean
  tone?: "default" | "destructive"
}

interface BuildActionItemsInput {
  isDirect: boolean
  isSimple: boolean
  isConnected: boolean
  title: string
  isBlockedByMe: boolean
  canFlashCall: boolean
  podcast: { isAvailable: boolean; isActive: boolean }
  restrictions: { write: string | null; voice: string | null }
}

/**
 * Construit la liste d'actions secondaires de la conversation
 * (appel éclair, podcast, tour de table, bloquer).
 */
export function buildConversationActionItems({
  isDirect,
  isSimple,
  isConnected,
  title,
  isBlockedByMe,
  canFlashCall,
  podcast,
  restrictions,
}: BuildActionItemsInput): ConversationActionItem[] {
  const offline = "Disponible une fois connecté"
  const items: ConversationActionItem[] = []

  if (canFlashCall) {
    items.push({
      id: "flash-call",
      icon: FlashIcon,
      label: "Appel éclair",
      description: isConnected ? "Un point rapide, qui se termine tout seul" : offline,
      isDisabled: !isConnected,
    })
  }

  if (podcast.isAvailable) {
    items.push({
      id: "podcast",
      icon: PodcastIcon,
      label: "Mode podcast",
      description: podcast.isActive ? "En cours · touchez pour le gérer" : "Toute la conversation, d’une traite",
      isActive: podcast.isActive,
    })
  }

  if (!isDirect && !isSimple) {
    const restriction = roundTableRestriction({
      voiceRestriction: restrictions.voice,
      writeRestriction: restrictions.write,
    })
    items.push({
      id: "round-table",
      icon: ROUND_TABLE_ICON,
      label: "Tour de table",
      description: restriction ?? (isConnected ? "Poser une question à tout le groupe" : offline),
      isDisabled: restriction !== null || !isConnected,
    })
  }

  if (isDirect) {
    items.push(
      isBlockedByMe
        ? {
            id: "unblock",
            icon: UserUnlock01Icon,
            label: `Débloquer ${title}`,
            description: "Tout redevient possible entre vous",
          }
        : {
            id: "block",
            icon: UserBlock01Icon,
            label: `Bloquer ${title}`,
            description: "Plus rien ne passe, dans un sens comme dans l’autre",
            tone: "destructive",
          }
    )
  }

  return items
}
