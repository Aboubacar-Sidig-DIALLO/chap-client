import { applySimpleMode, readStoredSimpleMode, storeSimpleMode, transitionSimpleMode } from "./simple-mode-dom"

/**
 * Le mode simplifié, partagé par tous les écrans : actif ou non sur cet
 * appareil. Côté serveur, rien n'est connu (mode standard) ; le script posé
 * avant peinture corrige l'affichage, et les composants suivent dès l'hydratation.
 */

let snapshot: boolean | null = null
const listeners = new Set<() => void>()

function publish(next: boolean) {
  if (snapshot === next) return
  snapshot = next
  for (const listener of listeners) listener()
}

export const simpleModeStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  getSnapshot: () => (snapshot ??= readStoredSimpleMode()),
  getServerSnapshot: () => false,

  /** Choix de l'utilisateur : mémorisé, puis appliqué en fondu. */
  setEnabled(enabled: boolean) {
    storeSimpleMode(enabled)
    transitionSimpleMode(enabled)
    publish(enabled)
  },

  /** Choisi dans un autre onglet : on suit. */
  sync() {
    const next = readStoredSimpleMode()
    transitionSimpleMode(next)
    publish(next)
  },

  /** Réapplique sans transition (React efface l'attribut de `<html>` au remontage de développement). */
  restore() {
    const next = readStoredSimpleMode()
    applySimpleMode(next)
    publish(next)
  },
}
