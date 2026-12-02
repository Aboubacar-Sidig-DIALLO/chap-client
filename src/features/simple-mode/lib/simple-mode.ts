/**
 * Mode simplifié : un orbe plus grand, moins de boutons, des textes plus gros
 * et des consignes en toutes lettres. Pensé pour qui est peu à l'aise avec
 * l'écrit ou les écrans (parents, grands-parents…), sans rien changer pour
 * les autres.
 *
 * Mémorisé sur l'appareil, comme le thème : c'est l'appareil de la personne
 * qui s'adapte (un proche peut l'activer pour elle), et il s'applique dès les
 * pages de connexion, avant même d'avoir un compte.
 *
 * Deux façons de s'y adapter, selon ce qui change :
 * - l'apparence seule (taille, masquer un bouton accessoire) : la variante
 *   Tailwind `simple:` (`simple:text-lg`, `simple:hidden`), appliquée dès la
 *   première peinture ;
 * - le comportement ou la structure (consignes, taille de l'orbe, options
 *   désactivées) : le hook `useSimpleMode()`.
 */

/** Clé `localStorage` : une simple préférence d'affichage, rien de sensible. */
export const SIMPLE_MODE_STORAGE_KEY = "simple-mode"

/** Valeur stockée quand le mode est actif ; toute autre valeur (ou aucune) : mode standard. */
export const SIMPLE_MODE_ON = "on"

/**
 * Attribut posé sur `<html>` : la variante `simple:` de Tailwind et les règles
 * de `globals.css` (textes agrandis, contraste renforcé) en dépendent.
 */
export const SIMPLE_MODE_ATTRIBUTE = "data-simple"

export function isSimpleModeValue(value: unknown) {
  return value === SIMPLE_MODE_ON
}
