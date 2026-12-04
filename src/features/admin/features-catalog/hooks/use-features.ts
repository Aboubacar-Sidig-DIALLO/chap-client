"use client"

import { useCallback, useEffect, useState } from "react"
import { ApiError, getErrorMessage } from "@/lib/api"
import { loadFeature, loadFeatureCatalog } from "../lib/api"
import type { FeatureCatalog, FeatureDoc } from "../types"

type Loaded<T> = { data: T | null; error: string | null; notFound: boolean; reload: () => void }

/** Une donnée chargée par `load`, rechargée quand `key` change ou sur `reload`. */
function useLoaded<T>(key: string, load: () => Promise<T>): Loaded<T> {
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null; notFound: boolean }>({
    key: "",
    data: null,
    error: null,
    notFound: false,
  })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let isCurrent = true
    load()
      .then((data) => {
        if (isCurrent) setState({ key, data, error: null, notFound: false })
      })
      .catch((error: unknown) => {
        if (!isCurrent) return
        const notFound = error instanceof ApiError && (error.status === 404 || error.status === 400)
        setState({ key, data: null, error: getErrorMessage(error), notFound })
      })
    return () => {
      isCurrent = false
    }
    // `load` dépend de `key` : la clé suffit à décider du rechargement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version])

  const reload = useCallback(() => setVersion((current) => current + 1), [])
  // Une réponse pour une autre clé (fiche précédente) ne s'affiche pas.
  const isCurrent = state.key === key
  return {
    data: isCurrent ? state.data : null,
    error: isCurrent ? state.error : null,
    notFound: isCurrent && state.notFound,
    reload,
  }
}

/** Les domaines et le résumé de chaque fiche. */
export function useFeatureCatalog(): Loaded<FeatureCatalog> {
  return useLoaded("catalog", loadFeatureCatalog)
}

/** Une fiche complète. */
export function useFeature(slug: string): Loaded<FeatureDoc> {
  return useLoaded(slug, () => loadFeature(slug))
}
