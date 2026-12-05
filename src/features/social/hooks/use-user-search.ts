"use client"

import { useEffect, useState } from "react"
import { getErrorMessage } from "@/lib/api"
import { socialApi } from "../lib/api"
import { SEARCH_DEBOUNCE_MS, SEARCH_MIN_LENGTH } from "../lib/config"
import type { GroupSearchResult, GroupVoiceDescription, JoinStatus, Relation, SearchResult } from "../types"
import { useDebouncedValue } from "./use-debounced-value"

interface SearchState {
  /** Recherche à laquelle correspondent `results` / `error`. */
  query: string
  results: SearchResult[]
  /** Groupes publics du même nom. */
  groups: GroupSearchResult[]
  error: string | null
}

const EMPTY: SearchState = { query: "", results: [], groups: [], error: null }

/**
 * Recherche de personnes et de groupes publics par leur nom, lancée quand la
 * saisie se stabilise.
 * Une recherche dépassée est annulée : seule la dernière s'affiche.
 */
export function useUserSearch(input: string) {
  const query = input.trim()
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS)
  const [state, setState] = useState<SearchState>(EMPTY)

  useEffect(() => {
    if (debouncedQuery.length < SEARCH_MIN_LENGTH) return

    const controller = new AbortController()
    Promise.all([
      socialApi.searchUsers(debouncedQuery, controller.signal),
      socialApi.searchGroups(debouncedQuery, controller.signal),
    ])
      .then(([results, groups]) => setState({ query: debouncedQuery, results, groups, error: null }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ query: debouncedQuery, results: [], groups: [], error: getErrorMessage(error) })
        }
      })
    return () => controller.abort()
  }, [debouncedQuery])

  /**
   * Après une action (demande envoyée, acceptée…), met à jour le résultat
   * concerné. Le mot ne reste que le temps de la demande.
   */
  function updateRelation(
    userId: string,
    relation: Relation,
    extras?: { expiresAt?: string | null; message?: string | null; voice?: GroupVoiceDescription | null },
  ) {
    const isPending = relation === "incoming" || relation === "outgoing"
    setState((current) => ({
      ...current,
      results: current.results.map((user) =>
        user.id === userId
          ? {
              ...user,
              relation,
              expiresAt: relation === "none" ? null : (extras?.expiresAt ?? user.expiresAt),
              message: isPending ? (extras?.message ?? user.message) : null,
              voice: isPending ? (extras?.voice ?? user.voice) : null,
            }
          : user,
      ),
    }))
  }

  /** Après une demande (envoyée, retirée, entré aussitôt), met à jour le groupe concerné. */
  function updateGroupStatus(groupId: string, status: JoinStatus) {
    setState((current) => ({
      ...current,
      groups: current.groups.map((group) => (group.id === groupId ? { ...group, status } : group)),
    }))
  }

  const isActive = query.length >= SEARCH_MIN_LENGTH

  return {
    /** La saisie est assez longue : la recherche remplace l'accueil. */
    isActive,
    /** Saisie trop courte, mais commencée. */
    needsMoreCharacters: query.length > 0 && !isActive,
    /** Une recherche plus récente que les résultats affichés est en cours. */
    isSearching: isActive && state.query !== query,
    /** Résultats de la dernière recherche aboutie (gardés pendant la suivante, sans clignotement). */
    results: state.results,
    groups: state.groups,
    error: state.query === query ? state.error : null,
    updateRelation,
    updateGroupStatus,
  }
}
