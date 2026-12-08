/**
 * « Et si vous le disiez ? » : quand un message écrit s'allonge, le
 * compositeur propose, une fois, de le dire plutôt (voir `useSayItInstead`).
 */

/** Lignes affichées dans le champ à partir desquelles le message est jugé long. */
export const SAY_IT_MIN_LINES = 4

/**
 * Et au moins autant de caractères : quatre lignes courtes (une liste, une
 * adresse) se lisent mieux qu'elles ne s'écoutent.
 */
export const SAY_IT_MIN_CHARS = 120

/** Le message mérite-t-il qu'on propose de le dire ? */
export function isLongMessage(text: string, visualLines: number) {
  return visualLines >= SAY_IT_MIN_LINES && text.trim().length >= SAY_IT_MIN_CHARS
}

/**
 * Lignes réellement affichées par le champ (retours automatiques compris),
 * d'après sa hauteur de contenu : le champ grandit avec le texte
 * (`field-sizing: content`), `scrollHeight` reste juste au-delà de sa hauteur
 * maximale. À défaut de hauteur de ligne exploitable : les sauts de ligne.
 */
export function countVisualLines(field: HTMLTextAreaElement) {
  const style = getComputedStyle(field)
  const lineHeight = Number.parseFloat(style.lineHeight)
  if (!Number.isFinite(lineHeight) || lineHeight <= 0) return field.value.split("\n").length

  const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom)
  return Math.max(1, Math.round((field.scrollHeight - padding) / lineHeight))
}
