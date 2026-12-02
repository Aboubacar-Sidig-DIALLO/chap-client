"use client"

import { useLayoutEffect, useRef } from "react"
import { useServerInsertedHTML } from "next/navigation"
import { SIMPLE_MODE_STORAGE_KEY } from "../lib/simple-mode"
import { SIMPLE_MODE_SCRIPT } from "../lib/simple-mode-script"
import { simpleModeStore } from "../lib/simple-mode-store"

/**
 * Tient le mode simplifié à jour sur toutes les pages : posé avant la première
 * peinture (script inséré dans le HTML du serveur), puis suivi quand il change
 * dans un autre onglet.
 */
export function SimpleModeController() {
  const isScriptInserted = useRef(false)

  useServerInsertedHTML(() => {
    if (isScriptInserted.current) return null
    isScriptInserted.current = true
    return <script dangerouslySetInnerHTML={{ __html: SIMPLE_MODE_SCRIPT }} />
  })

  useLayoutEffect(() => {
    simpleModeStore.restore()

    function handleStorage(event: StorageEvent) {
      if (event.key === null || event.key === SIMPLE_MODE_STORAGE_KEY) simpleModeStore.sync()
    }
    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [])

  return null
}
