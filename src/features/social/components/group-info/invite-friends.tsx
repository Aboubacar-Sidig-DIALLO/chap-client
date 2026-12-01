"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { getErrorMessage } from "@/lib/api"
import { useDebouncedValue } from "../../hooks/use-debounced-value"
import { socialApi } from "../../lib/api"
import { GROUP_MAX_MEMBERS, SEARCH_DEBOUNCE_MS, SEARCH_MIN_LENGTH } from "../../lib/config"
import type { GroupSummary, PublicUser } from "../../types"
import { FriendPicker } from "../friend-picker"
import { SearchField } from "../search-field"
import { ViewHeader, type RunAction } from "./shared"

interface InviteFriendsProps {
  group: GroupSummary
  friends: PublicUser[]
  run: RunAction
  error: React.ReactNode
  onInvite: (memberIds: string[]) => Promise<void>
  onBack: () => void
}

/**
 * Inviter des personnes, amies ou non, qui ne sont ni membres ni déjà
 * invitées : vos amis d'abord, n'importe qui en cherchant son nom. Chacun
 * n'entre qu'en acceptant ; les invitations en attente comptent dans la
 * limite de places. Les personnes cochées le restent d'une recherche à
 * l'autre, en tête de liste.
 */
export function InviteFriends({ group, friends, run, error, onInvite, onBack }: InviteFriendsProps) {
  const [selected, setSelected] = useState<ReadonlyMap<string, PublicUser>>(new Map())
  const [query, setQuery] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const search = usePeopleSearch(query)

  const unavailableIds = new Set([
    ...group.members.map((member) => member.id),
    ...group.pendingInvitations.map((invitation) => invitation.user.id),
  ])
  const isAvailable = (user: PublicUser) => !unavailableIds.has(user.id)
  const found = (search.isActive ? search.results : friends).filter(isAvailable)
  // Cochés hors de la liste affichée (autre recherche) : gardés en vue, en tête.
  const keptSelected = [...selected.values()].filter((user) => !found.some((item) => item.id === user.id))
  const shown = [...keptSelected, ...found]
  const isFull = unavailableIds.size + selected.size >= GROUP_MAX_MEMBERS
  const submitLabel = selected.size > 1 ? `Inviter ${selected.size} personnes` : "Inviter"

  function toggle(userId: string) {
    const user = shown.find((item) => item.id === userId)
    if (!user) return
    setSelected((current) => {
      const next = new Map(current)
      if (next.has(userId)) next.delete(userId)
      else next.set(userId, user)
      return next
    })
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (selected.size === 0 || isSaving) return
    setIsSaving(true)
    if (await run(() => onInvite([...selected.keys()]))) onBack()
    else setIsSaving(false)
  }

  return (
    <>
      <ViewHeader title="Ajouter des membres" description={`à « ${group.name} »`} onBack={onBack} />

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-4">
        <SearchField
          value={query}
          onChange={setQuery}
          isSearching={search.isSearching}
          placeholder="Rechercher une personne"
          label="Rechercher une personne à inviter, amie ou non, par son nom"
          showShortcut={false}
        />

        {shown.length > 0 ? (
          <FriendPicker
            friends={shown}
            selectedIds={new Set(selected.keys())}
            onToggle={toggle}
            isFull={isFull}
            label={search.isActive ? "Résultats" : "Vos amis"}
          />
        ) : (
          <EmptyState query={query} isActive={search.isActive} isSearching={search.isSearching} error={search.error} />
        )}

        <p className="px-1 text-xs text-muted-foreground">
          Amis ou non, chacun reçoit une invitation et rejoint le groupe seulement s&apos;il l&apos;accepte.
        </p>
        {error}
        <Button type="submit" size="lg" disabled={selected.size === 0 || isSaving} className="h-12 shrink-0 text-base sm:h-11">
          {isSaving && <Spinner />}
          {submitLabel}
        </Button>
      </form>
    </>
  )
}

/** Rien à cocher : on dit pourquoi, et quoi faire. */
function EmptyState({
  query,
  isActive,
  isSearching,
  error,
}: {
  query: string
  isActive: boolean
  isSearching: boolean
  error: string | null
}) {
  if (isSearching) return null
  const text = error
    ? error
    : isActive
      ? `Personne d'autre ne s'appelle « ${query.trim()} » ici.`
      : query.trim().length > 0
        ? "Encore une lettre…"
        : "Tous vos amis sont déjà membres ou invités. Cherchez une personne par son nom pour l'inviter."
  return (
    <p role={error ? "alert" : undefined} className="rounded-2xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
      {text}
    </p>
  )
}

interface PeopleSearchState {
  /** Recherche à laquelle correspondent `results` / `error`. */
  query: string
  results: PublicUser[]
  error: string | null
}

/**
 * Personnes dont le nom correspond, amies ou non, cherchées quand la saisie
 * se stabilise ; une recherche dépassée est annulée.
 */
function usePeopleSearch(input: string) {
  const query = input.trim()
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS)
  const [state, setState] = useState<PeopleSearchState>({ query: "", results: [], error: null })

  useEffect(() => {
    if (debouncedQuery.length < SEARCH_MIN_LENGTH) return
    const controller = new AbortController()
    socialApi
      .searchUsers(debouncedQuery, controller.signal)
      .then((results) =>
        setState({
          query: debouncedQuery,
          results: results.map(({ id, name, image }) => ({ id, name, image })),
          error: null,
        })
      )
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ query: debouncedQuery, results: [], error: getErrorMessage(error) })
        }
      })
    return () => controller.abort()
  }, [debouncedQuery])

  const isActive = query.length >= SEARCH_MIN_LENGTH
  return {
    isActive,
    isSearching: isActive && state.query !== query,
    results: isActive ? state.results : [],
    error: isActive && state.query === query ? state.error : null,
  }
}
