"use client"

import { HeadsetIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ExpandingButtonGroup,
  type ExpandingButtonItem,
} from "@/components/expanding-button-group"
import type { ConversationActionItem } from "./conversation-action-items"

export interface DesktopCallAction {
  /** Libellé court dans la capsule (« Appeler », « Appel direct »). */
  label: string
  disabled: boolean
  onClick: () => void
}

interface ConversationActionsDesktopProps {
  items: ConversationActionItem[]
  hasActive: boolean
  onSelect: (id: ConversationActionItem["id"]) => void
  /** Appel / direct en tête de capsule ; `null` s'il n'est pas proposé ici. */
  call: DesktopCallAction | null
}

/**
 * Desktop : une seule capsule Expanding — appel en premier, puis les actions
 * secondaires. Bloquer garde le ton danger.
 */
export function ConversationActionsDesktop({
  items,
  hasActive,
  onSelect,
  call,
}: ConversationActionsDesktopProps) {
  const expandingItems: ExpandingButtonItem[] = [
    ...(call
      ? [
          {
            id: "call",
            label: call.label,
            icon: <HugeiconsIcon icon={HeadsetIcon} strokeWidth={1.8} />,
            disabled: call.disabled,
            onClick: call.onClick,
          },
        ]
      : []),
    ...items.map((item) => ({
      id: item.id,
      label: item.label,
      icon: <HugeiconsIcon icon={item.icon} strokeWidth={2} />,
      disabled: item.isDisabled,
      tone: (item.tone === "destructive" ? "danger" : "default") as "danger" | "default",
      onClick: () => onSelect(item.id),
    })),
  ]

  if (expandingItems.length === 0) return null

  return (
    <span className="relative">
      <ExpandingButtonGroup
        items={expandingItems}
        size="sm"
        label="Actions de la conversation"
        defaultExpandedId={call && !call.disabled ? "call" : null}
        className="bg-card text-voice shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--voice)_28%,var(--border))]"
      />
      {/* Podcast en cours : un point, pour le retrouver sans ouvrir le libellé. */}
      {hasActive ? (
        <span
          aria-hidden
          className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-read ring-2 ring-background"
        />
      ) : null}
    </span>
  )
}
