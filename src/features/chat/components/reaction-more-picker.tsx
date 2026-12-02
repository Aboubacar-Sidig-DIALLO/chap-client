"use client"

import { useState } from "react"
import { Add01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { EmojiPicker, type EmojiPickerListComponents } from "frimousse"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import { isReactionEmoji, type ReactionEmoji } from "../lib/config"

const LIST_COMPONENTS: Partial<EmojiPickerListComponents> = {
  CategoryHeader: ({ category, ...props }) => (
    <div {...props} className="bg-popover px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">
      {category.label}
    </div>
  ),
  Row: ({ children, ...props }) => (
    <div {...props} className="scroll-my-1.5 px-1.5">
      {children}
    </div>
  ),
  Emoji: ({ emoji, ...props }) => (
    <button
      {...props}
      className="grid size-9 place-items-center rounded-lg text-2xl transition-[background-color,scale] duration-150 data-active:scale-110 data-active:bg-accent"
    >
      {emoji.emoji}
    </button>
  ),
}

interface ReactionMorePickerProps {
  onSelect: (emoji: ReactionEmoji) => void
  /** Taille du déclencheur, alignée sur la barre de réactions. */
  size?: "default" | "lg"
  className?: string
}

/**
 * Ouvre le sélecteur d'emojis pour une réaction hors raccourcis suggérés.
 * Un seul choix : le panneau se ferme ensuite.
 */
export function ReactionMorePicker({ onSelect, size = "default", className }: ReactionMorePickerProps) {
  const [open, setOpen] = useState(false)

  function handleSelect(emoji: string) {
    if (!isReactionEmoji(emoji)) return
    onSelect(emoji)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        aria-label="Choisir un autre emoji"
        title="Autre emoji"
        className={cn(
          "grid place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:bg-muted data-popup-open:text-foreground",
          size === "lg" ? "size-11 simple:size-14" : "size-10",
          className
        )}
      >
        <HugeiconsIcon icon={Add01Icon} size={size === "lg" ? 22 : 18} strokeWidth={2} />
      </PopoverTrigger>

      <PopoverContent side="top" align="center" className="w-auto p-0">
        <EmojiPicker.Root
          locale="fr"
          columns={8}
          onEmojiSelect={({ emoji }) => handleSelect(emoji)}
          className="isolate flex h-80 w-[min(19.5rem,calc(100vw-2rem))] flex-col"
        >
          <EmojiPicker.Search
            placeholder="Rechercher un emoji…"
            className="m-2 h-9 rounded-lg bg-muted px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
          <EmojiPicker.Viewport className="relative flex-1 outline-none">
            <EmojiPicker.Loading className="absolute inset-0 grid place-items-center text-muted-foreground">
              <Spinner size={18} />
            </EmojiPicker.Loading>
            <EmojiPicker.Empty className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
              Aucun emoji trouvé
            </EmojiPicker.Empty>
            <EmojiPicker.List className="pb-2 select-none" components={LIST_COMPONENTS} />
          </EmojiPicker.Viewport>
        </EmojiPicker.Root>
      </PopoverContent>
    </Popover>
  )
}
