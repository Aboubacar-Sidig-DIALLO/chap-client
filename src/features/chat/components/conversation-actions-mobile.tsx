"use client"

import { MoreVerticalIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { cn } from "@/lib/utils"
import type { ConversationActionItem } from "./conversation-action-items"

interface ConversationActionsMobileProps {
  items: ConversationActionItem[]
  hasActive: boolean
  onSelect: (id: ConversationActionItem["id"]) => void
}

/**
 * Mobile : menu « ⋯ » avec titre + description — chaque geste dit ce qu'il fait.
 */
export function ConversationActionsMobile({
  items,
  hasActive,
  onSelect,
}: ConversationActionsMobileProps) {
  return (
    <Menu>
      <MenuTrigger
        aria-label={hasActive ? "Plus d'actions (podcast en cours)" : "Plus d'actions"}
        className="relative grid size-11 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-popup-open:bg-muted data-popup-open:text-foreground"
      >
        <HugeiconsIcon icon={MoreVerticalIcon} size={20} strokeWidth={2} />
        {hasActive ? (
          <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-read ring-2 ring-background" />
        ) : null}
      </MenuTrigger>
      <MenuContent className="w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl p-1.5">
        {items.map((item, index) => (
          <div key={item.id}>
            {/* Bloquer se tient à part, sous un trait : on ne le touche pas par mégarde. */}
            {item.tone === "destructive" && index > 0 ? <MenuSeparator /> : null}
            <ActionMenuItem item={item} onSelect={() => onSelect(item.id)} />
          </div>
        ))}
      </MenuContent>
    </Menu>
  )
}

/** Une entrée du menu : l'icône dans sa pastille, le nom, et ce qu'elle fait. */
function ActionMenuItem({
  item,
  onSelect,
}: {
  item: ConversationActionItem
  onSelect: () => void
}) {
  const isDestructive = item.tone === "destructive"

  return (
    <MenuItem
      tone={item.tone}
      disabled={item.isDisabled}
      onClick={onSelect}
      className="min-h-14 gap-3 rounded-xl px-2 py-2 [&_svg]:size-[18px]"
    >
      <span
        aria-hidden
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl",
          isDestructive ? "bg-destructive/10" : item.isActive ? "bg-read/12 [&_svg]:text-read" : "bg-muted"
        )}
      >
        <HugeiconsIcon icon={item.icon} strokeWidth={2} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{item.label}</span>
        <span
          className={cn(
            "truncate text-xs",
            isDestructive ? "text-destructive/70" : item.isActive ? "text-read" : "text-muted-foreground"
          )}
        >
          {item.description}
        </span>
      </span>
    </MenuItem>
  )
}
