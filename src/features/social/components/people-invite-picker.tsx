"use client"

import { useState } from "react"
import { usePeopleSearch } from "../hooks/use-people-search"
import type { PublicUser } from "../types"
import { FriendPicker } from "./friend-picker"
import { SearchField } from "./search-field"

interface PeopleInvitePickerProps {
  friends: PublicUser[]
  selected: ReadonlyMap<string, PublicUser>
  onChange: (next: ReadonlyMap<string, PublicUser>) => void
  /** Identifiants déjà membres / déjà invités : non proposés. */
  unavailableIds?: ReadonlySet<string>
  /** Plus aucune case ne peut être cochée (groupe complet). */
  isFull?: boolean
  /** Libellé du champ de recherche. */
  searchLabel?: string
  /** Phrase sous la liste, pour rappeler la règle d'invitation. */
  hint?: string
}

/**
 * Choisir des personnes à inviter, amies ou non : vos amis d'abord, n'importe
 * qui en cherchant son nom. Les cochés restent visibles d'une recherche à
 * l'autre, en tête de liste.
 */
export function PeopleInvitePicker({
  friends,
  selected,
  onChange,
  unavailableIds = new Set(),
  isFull = false,
  searchLabel = "Rechercher une personne à inviter, amie ou non, par son nom",
  hint = "Amis ou non, chacun reçoit une invitation et rejoint le groupe seulement s'il l'accepte.",
}: PeopleInvitePickerProps) {
  const [query, setQuery] = useState("")
  const search = usePeopleSearch(query)

  const isAvailable = (user: PublicUser) => !unavailableIds.has(user.id)
  const found = (search.isActive ? search.results : friends).filter(isAvailable)
  const keptSelected = [...selected.values()].filter((user) => !found.some((item) => item.id === user.id))
  const shown = [...keptSelected, ...found]

  function toggle(userId: string) {
    const user = shown.find((item) => item.id === userId)
    if (!user) return
    const next = new Map(selected)
    if (next.has(userId)) next.delete(userId)
    else next.set(userId, user)
    onChange(next)
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <SearchField
        value={query}
        onChange={setQuery}
        isSearching={search.isSearching}
        placeholder="Rechercher une personne"
        label={searchLabel}
        showShortcut={false}
      />

      {shown.length > 0 ? (
        <FriendPicker
          friends={shown}
          selectedIds={new Set(selected.keys())}
          onToggle={toggle}
          isFull={isFull}
          label={search.isActive ? "Résultats" : friends.length > 0 ? "Vos amis" : "Personnes"}
        />
      ) : (
        <EmptyState
          query={query}
          isActive={search.isActive}
          isSearching={search.isSearching}
          error={search.error}
          hasFriends={friends.length > 0}
        />
      )}

      <p className="px-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}

function EmptyState({
  query,
  isActive,
  isSearching,
  error,
  hasFriends,
}: {
  query: string
  isActive: boolean
  isSearching: boolean
  error: string | null
  hasFriends: boolean
}) {
  if (isSearching) return null
  const text = error
    ? error
    : isActive
      ? `Personne d'autre ne s'appelle « ${query.trim()} » ici.`
      : query.trim().length > 0
        ? "Encore une lettre…"
        : hasFriends
          ? "Tous vos amis sont déjà membres ou invités. Cherchez une personne par son nom pour l'inviter."
          : "Cherchez une personne par son nom pour l'inviter, ou créez le groupe seul."
  return (
    <p role={error ? "alert" : undefined} className="rounded-2xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
      {text}
    </p>
  )
}
