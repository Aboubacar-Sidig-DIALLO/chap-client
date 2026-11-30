"use client"

import { useRef, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Emoji } from "@/features/chat/components/emoji"
import { EmojiPickerButton } from "@/features/chat/components/emoji-picker-button"
import { insertAtCursor } from "@/features/chat/lib/text-insert"
import { BROADCAST_MAX_TEXT_LENGTH } from "../lib/config"

/** Le compteur de caractères n'apparaît qu'à l'approche de la limite. */
const COUNTER_FROM = BROADCAST_MAX_TEXT_LENGTH * 0.9

/** Les emojis des annonces : fête, vœux, nouvelles, remerciements. Le reste est dans le panneau. */
const QUICK_EMOJIS = ["🎉", "🥳", "❤️", "🏠", "🙏", "✨", "👋", "😊"]

interface BroadcastTextDraftProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

/**
 * L'annonce écrite : quelques mots, et des emojis, qui partiront tels quels
 * chez chacun. Les emojis des annonces sont à un toucher sous le champ ; tous
 * les autres, dans le panneau (recherche en français), et chacun se glisse à
 * la place du curseur.
 */
export function BroadcastTextDraft({ value, onChange, disabled = false }: BroadcastTextDraftProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [isPickerOpen, setIsPickerOpen] = useState(false)

  function insertEmoji(emoji: string) {
    const textarea = textareaRef.current
    const inserted = insertAtCursor(value, emoji, textarea, BROADCAST_MAX_TEXT_LENGTH)
    if (!inserted) return

    onChange(inserted.value)
    // Le curseur se place juste après l'emoji ; depuis le panneau, le focus y revient à sa fermeture.
    requestAnimationFrame(() => {
      if (!isPickerOpen) textarea?.focus()
      textarea?.setSelectionRange(inserted.caret, inserted.caret)
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Textarea
          ref={textareaRef}
          autoFocus
          aria-label="Votre annonce écrite"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          maxLength={BROADCAST_MAX_TEXT_LENGTH}
          placeholder="J'ai déménagé ! Bonne année à tous !…"
          autoCapitalize="sentences"
          className="max-h-40 min-h-20 rounded-3xl bg-muted/40 py-3.5 pr-12 pl-4"
        />
        <EmojiPickerButton
          open={isPickerOpen}
          onOpenChange={setIsPickerOpen}
          onSelect={insertEmoji}
          finalFocus={textareaRef}
          disabled={disabled}
          align="end"
          className="absolute right-1.5 bottom-1.5 size-9 rounded-full"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div role="group" aria-label="Emojis suggérés" className="-ml-1 flex flex-wrap gap-0.5">
          {QUICK_EMOJIS.map((emoji) => (
            <QuickEmoji key={emoji} emoji={emoji} disabled={disabled} onSelect={insertEmoji} />
          ))}
        </div>
        {value.length >= COUNTER_FROM && (
          <p className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {value.length} / {BROADCAST_MAX_TEXT_LENGTH}
          </p>
        )}
      </div>
    </div>
  )
}

interface QuickEmojiProps {
  emoji: string
  disabled: boolean
  onSelect: (emoji: string) => void
}

/** Un emoji à un toucher : il s'anime au survol, et rebondit sous le doigt. */
function QuickEmoji({ emoji, disabled, onSelect }: QuickEmojiProps) {
  const [isActive, setIsActive] = useState(false)

  return (
    <button
      type="button"
      aria-label={`Ajouter ${emoji}`}
      disabled={disabled}
      // Ne vole pas le focus au champ : le curseur reste où il était.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onSelect(emoji)}
      onPointerEnter={() => setIsActive(true)}
      onPointerLeave={() => setIsActive(false)}
      onFocus={() => setIsActive(true)}
      onBlur={() => setIsActive(false)}
      className="grid size-9 place-items-center rounded-full outline-none transition-[background-color,scale] duration-150 ease-out hover:scale-110 hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90 disabled:opacity-50"
    >
      <Emoji emoji={emoji} size={22} animated={isActive} />
    </button>
  )
}
