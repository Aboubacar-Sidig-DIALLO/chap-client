"use client"

import { createContext, use, useId, useState } from "react"
import type { PublicUser } from "@/features/social/types"
import { findMentionQuery, insertMention, type MentionSuggestion, suggestMembers } from "../lib/mentions"

/**
 * Les membres qu'on peut mentionner dans la conversation ouverte (tous sauf
 * soi) ; vide entre amis, où « @ » reste un simple caractère.
 */
export const MentionMembersContext = createContext<readonly PublicUser[]>([])

export function useMentionMembers() {
  return use(MentionMembersContext)
}

interface MentionAutocompleteOptions {
  value: string
  /** Applique le texte, une fois la mention insérée. */
  onValueChange: (value: string) => void
  fieldRef: React.RefObject<HTMLTextAreaElement | null>
  members: readonly PublicUser[]
}

/**
 * Saisie d'une mention dans un champ de texte : « @ » ouvre la liste des
 * membres, filtrée lettre après lettre ; ↑ ↓ pour choisir, Entrée ou Tab
 * pour insérer, Échap pour fermer (la liste se rouvre au prochain « @ »).
 *
 * Le champ garde le focus tout du long (motif « combobox » : l'option active
 * est annoncée par `aria-activedescendant`).
 */
export function useMentionAutocomplete({ value, onValueChange, fieldRef, members }: MentionAutocompleteOptions) {
  const listboxId = useId()
  /** Position du curseur dans le champ ; `null` : le champ n'a pas le focus. */
  const [caret, setCaret] = useState<number | null>(null)
  /** Mention en cours dont la liste a été fermée (Échap) : la position de son « @ ». */
  const [dismissedAt, setDismissedAt] = useState<number | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  const query = caret !== null && members.length > 0 ? findMentionQuery(value, caret) : null
  const suggestions = query ? suggestMembers(members, query.text) : []
  const isOpen = query !== null && query.start !== dismissedAt && suggestions.length > 0

  // Nouvelle saisie : la première proposition redevient active ; plus de mention en cours, Échap est oublié.
  const queryKey = query && `${query.start}:${query.text}`
  const [seenQueryKey, setSeenQueryKey] = useState(queryKey)
  if (queryKey !== seenQueryKey) {
    setSeenQueryKey(queryKey)
    setActiveIndex(0)
    if (!query) setDismissedAt(null)
  }
  const active = isOpen ? suggestions[Math.min(activeIndex, suggestions.length - 1)] : undefined

  function optionId(suggestion: MentionSuggestion) {
    return `${listboxId}-${suggestion.member.id}`
  }

  /** Remplace « @Ab » par « @Aboubacar », curseur juste après. */
  function select(member: PublicUser) {
    if (!query) return
    const next = insertMention(value, query, member.name)
    onValueChange(next.value)
    setCaret(next.caret)
    requestAnimationFrame(() => {
      const field = fieldRef.current
      field?.focus()
      field?.setSelectionRange(next.caret, next.caret)
    })
  }

  /** Suit le curseur (frappe, clic, flèches) : la liste suit la mention qu'il touche. */
  function handleSelect(event: React.SyntheticEvent<HTMLTextAreaElement>) {
    const { selectionStart, selectionEnd } = event.currentTarget
    setCaret(selectionStart === selectionEnd ? selectionStart : null)
  }

  /** Renvoie `true` si la touche a servi à la liste (le champ ne doit pas la traiter). */
  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>): boolean {
    if (!isOpen || !query || event.nativeEvent.isComposing) return false

    const count = suggestions.length
    const current = Math.min(activeIndex, count - 1)
    switch (event.key) {
      case "ArrowDown":
        setActiveIndex((current + 1) % count)
        break
      case "ArrowUp":
        setActiveIndex((current - 1 + count) % count)
        break
      case "Enter":
      case "Tab":
        if (event.shiftKey) return false
        select(suggestions[current].member)
        break
      case "Escape":
        setDismissedAt(query.start)
        break
      default:
        return false
    }
    event.preventDefault()
    return true
  }

  return {
    isOpen,
    suggestions,
    activeId: active && optionId(active),
    listboxId,
    optionId,
    setActiveIndex,
    select,
    /** À brancher sur le champ : `onSelect`, `onBlur`, `onKeyDown` (avant les siens) et ses attributs ARIA. */
    handleSelect,
    handleBlur: () => setCaret(null),
    handleKeyDown,
    fieldProps: {
      "aria-autocomplete": "list" as const,
      "aria-controls": isOpen ? listboxId : undefined,
      "aria-activedescendant": active ? optionId(active) : undefined,
    },
  }
}

export type MentionAutocomplete = ReturnType<typeof useMentionAutocomplete>
