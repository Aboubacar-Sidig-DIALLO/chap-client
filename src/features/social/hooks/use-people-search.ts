"use client"

import { useEffect, useState } from "react"
import { getErrorMessage } from "@/lib/api"
import { useDebouncedValue } from "./use-debounced-value"
import { socialApi } from "../lib/api"
import { SEARCH_DEBOUNCE_MS, SEARCH_MIN_LENGTH } from "../lib/config"
import type { PublicUser } from "../types"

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
export function usePeopleSearch(input: string) {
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
