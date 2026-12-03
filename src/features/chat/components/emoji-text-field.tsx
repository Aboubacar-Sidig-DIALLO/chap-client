"use client"

import { useRef, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { insertAtCursor } from "../lib/text-insert"
import { Emoji } from "./emoji"
import { EmojiPickerButton } from "./emoji-picker-button"

/** Le compteur de caractères n'apparaît qu'à l'approche de la limite : pas de pression inutile. */
const COUNTER_FROM_RATIO = 0.8

interface EmojiTextFieldProps {
  value: string
  onChange: (value: string) => void
  maxLength: number
  /** Nom du champ, lu par les lecteurs d'écran (sans étiquette visible). */
  label?: string
  /** Relie le champ à une étiquette visible (`<label htmlFor>`). */
  id?: string
  placeholder?: string
  disabled?: boolean
  autoFocus?: boolean
  /** Les emojis du moment, à un toucher sous le champ ; tous les autres sont dans le panneau. */
  quickEmojis?: readonly string[]
  /**
   * Une seule ligne (une question) : Entrée valide le formulaire au lieu
   * d'aller à la ligne, et un saut de ligne collé devient une espace.
   */
  singleLine?: boolean
  className?: string
}

/**
 * Un champ de texte avec ses emojis : le bouton du panneau (recherche en
 * français, plusieurs d'affilée) dans le champ, les emojis du moment à un
 * toucher dessous. Chaque emoji se glisse à la place du curseur, jamais
 * au-delà de la longueur permise (il n'est jamais coupé en deux).
 */
export function EmojiTextField({
  value,
  onChange,
  maxLength,
  label,
  id,
  placeholder,
  disabled = false,
  autoFocus = false,
  quickEmojis = [],
  singleLine = false,
  className,
}: EmojiTextFieldProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const showCounter = value.length >= maxLength * COUNTER_FROM_RATIO

  function insertEmoji(emoji: string) {
    const textarea = textareaRef.current
    const inserted = insertAtCursor(value, emoji, textarea, maxLength)
    if (!inserted) return

    onChange(inserted.value)
    // Le curseur se place juste après l'emoji ; depuis le panneau, le focus y revient à sa fermeture.
    requestAnimationFrame(() => {
      if (!isPickerOpen) textarea?.focus()
      textarea?.setSelectionRange(inserted.caret, inserted.caret)
    })
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!singleLine || event.key !== "Enter" || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="relative">
        <Textarea
          ref={textareaRef}
          id={id}
          aria-label={id ? undefined : label}
          value={value}
          rows={singleLine ? 1 : undefined}
          autoFocus={autoFocus}
          disabled={disabled}
          maxLength={maxLength}
          placeholder={placeholder}
          autoCapitalize="sentences"
          onKeyDown={handleKeyDown}
          onChange={(event) => onChange(singleLine ? event.target.value.replace(/\s*\n\s*/g, " ") : event.target.value)}
          className={cn(
            "rounded-3xl bg-muted/40 py-3 pr-12 pl-4 text-base sm:text-sm",
            singleLine ? "min-h-11 resize-none" : "max-h-40 min-h-24"
          )}
        />
        <EmojiPickerButton
          open={isPickerOpen}
          onOpenChange={setIsPickerOpen}
          onSelect={insertEmoji}
          finalFocus={textareaRef}
          disabled={disabled}
          align="end"
          className={cn("absolute right-1.5 size-9 rounded-full", singleLine ? "top-1" : "bottom-1.5")}
        />
      </div>

      {(quickEmojis.length > 0 || showCounter) && (
        <div className="flex items-center justify-between gap-2">
          <div role="group" aria-label="Emojis suggérés" className="-ml-1 flex flex-wrap gap-0.5">
            {quickEmojis.map((emoji) => (
              <QuickEmoji key={emoji} emoji={emoji} disabled={disabled} onSelect={insertEmoji} />
            ))}
          </div>
          {showCounter && (
            <p className="shrink-0 pr-1 text-xs text-muted-foreground tabular-nums">
              {value.length} / {maxLength}
            </p>
          )}
        </div>
      )}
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
