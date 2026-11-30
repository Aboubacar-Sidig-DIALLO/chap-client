/**
 * Insère `text` à la place du curseur (ou de la sélection) d'un champ de
 * saisie, et dit où placer le curseur ensuite : juste après le texte inséré.
 * Sans curseur connu (champ jamais touché), le texte va à la fin.
 * Ce qui dépasserait `maxLength` n'est pas inséré (`null`) : un emoji n'est
 * jamais coupé en deux.
 */
export function insertAtCursor(
  value: string,
  text: string,
  field: Pick<HTMLTextAreaElement, "selectionStart" | "selectionEnd"> | null,
  maxLength = Infinity
): { value: string; caret: number } | null {
  const start = field?.selectionStart ?? value.length
  const end = field?.selectionEnd ?? value.length
  const next = value.slice(0, start) + text + value.slice(end)
  if (next.length > maxLength) return null
  return { value: next, caret: start + text.length }
}
