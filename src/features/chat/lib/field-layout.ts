/**
 * Disposition du champ de saisie : sur une ligne, il partage sa rangée avec
 * les boutons ; dès que le texte n'y tient plus, il prend toute la largeur
 * (voir `useFieldLayout`). Mesures faites avec la police réelle du champ.
 */

/** Marge de sécurité (px) : arrondis de rendu, place du curseur. */
const FIT_TOLERANCE_PX = 4

let measuringContext: CanvasRenderingContext2D | null | undefined

/** Largeur disponible pour le texte dans le champ, marges intérieures exclues. */
export function fieldContentWidth(field: HTMLTextAreaElement) {
  const style = getComputedStyle(field)
  return field.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight)
}

/**
 * Le texte tient-il sur une seule ligne de `width` pixels ? Un saut de ligne
 * répond non d'emblée. Sans mesure possible (pas de canvas), on s'en remet
 * à la hauteur du champ : une ligne de plus, et il ne tient plus.
 */
export function fitsOnOneLine(field: HTMLTextAreaElement, text: string, width: number) {
  if (text.includes("\n")) return false

  measuringContext ??= document.createElement("canvas").getContext("2d")
  if (!measuringContext) return field.scrollHeight <= field.clientHeight

  const style = getComputedStyle(field)
  measuringContext.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  return measuringContext.measureText(text).width <= width - FIT_TOLERANCE_PX
}
