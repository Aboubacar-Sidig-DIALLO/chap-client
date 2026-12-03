"use client"

import { EmojiTextField } from "@/features/chat/components/emoji-text-field"
import { BROADCAST_MAX_TEXT_LENGTH } from "../lib/config"

/** Les emojis des annonces : fête, vœux, nouvelles, remerciements. Le reste est dans le panneau. */
const QUICK_EMOJIS = ["🎉", "🥳", "❤️", "🏠", "🙏", "✨", "👋", "😊"]

interface BroadcastTextDraftProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

/**
 * L'annonce écrite : quelques mots, et des emojis, qui partiront tels quels
 * chez chacun (voir `EmojiTextField`).
 */
export function BroadcastTextDraft({ value, onChange, disabled = false }: BroadcastTextDraftProps) {
  return (
    <EmojiTextField
      value={value}
      onChange={onChange}
      maxLength={BROADCAST_MAX_TEXT_LENGTH}
      label="Votre annonce écrite"
      placeholder="J'ai déménagé ! Bonne année à tous !…"
      disabled={disabled}
      autoFocus
      quickEmojis={QUICK_EMOJIS}
    />
  )
}
