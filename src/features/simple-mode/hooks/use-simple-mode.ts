"use client"

import { useSyncExternalStore } from "react"
import { simpleModeStore } from "../lib/simple-mode-store"

/**
 * Le mode simplifié est-il actif sur cet appareil ? Les composants s'en
 * servent pour retirer l'accessoire et agrandir l'essentiel ; la taille des
 * textes, elle, suit d'elle-même (attribut `data-simple` et variante `simple:`).
 */
export function useSimpleMode() {
  return useSyncExternalStore(
    simpleModeStore.subscribe,
    simpleModeStore.getSnapshot,
    simpleModeStore.getServerSnapshot
  )
}
