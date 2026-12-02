import { SIMPLE_MODE_ATTRIBUTE, SIMPLE_MODE_ON, SIMPLE_MODE_STORAGE_KEY, isSimpleModeValue } from "./simple-mode"

/** Le choix mémorisé sur cet appareil ; mode standard si rien de valable n'est stocké. */
export function readStoredSimpleMode(): boolean {
  try {
    return isSimpleModeValue(localStorage.getItem(SIMPLE_MODE_STORAGE_KEY))
  } catch {
    return false
  }
}

export function storeSimpleMode(enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(SIMPLE_MODE_STORAGE_KEY, SIMPLE_MODE_ON)
    else localStorage.removeItem(SIMPLE_MODE_STORAGE_KEY)
  } catch {
    // Stockage indisponible (navigation privée stricte) : le choix vaut pour cette visite.
  }
}

/** Pose (ou retire) l'attribut sur `<html>`, comme `SIMPLE_MODE_SCRIPT` au chargement. */
export function applySimpleMode(enabled: boolean) {
  document.documentElement.toggleAttribute(SIMPLE_MODE_ATTRIBUTE, enabled)
}

/**
 * Bascule en fondu enchaîné : les textes changent de taille, toute la page se
 * réorganise ; un fondu évite de voir chaque bloc sauter à sa nouvelle place.
 * Sans View Transitions ou sous « réduire les animations » : immédiat.
 */
export function transitionSimpleMode(enabled: boolean) {
  const root = document.documentElement
  if (root.hasAttribute(SIMPLE_MODE_ATTRIBUTE) === enabled) return

  const canFade =
    typeof document.startViewTransition === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  if (!canFade) {
    applySimpleMode(enabled)
    return
  }
  document.startViewTransition(() => applySimpleMode(enabled))
}
