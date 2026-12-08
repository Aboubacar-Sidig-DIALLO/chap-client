"use client"

import { useRef, useState } from "react"
import { fieldContentWidth, fitsOnOneLine } from "../lib/field-layout"

/**
 * Le champ de saisie passe sur sa propre rangée dès que le texte ne tient plus
 * sur une ligne à côté des boutons — plus de colonnes vides au-dessus d'eux —
 * et y revient quand il y tient de nouveau (ou que le champ est vidé).
 *
 * La décision se prend toujours par rapport à la largeur de la disposition
 * compacte (mémorisée tant qu'on y est) : passer sur deux rangées élargit le
 * champ, mais ne le fait pas revenir aussitôt, donc pas de va-et-vient.
 */
export function useFieldLayout(value: string) {
  const [isWide, setIsWide] = useState(false)
  /** Largeur du texte dans la disposition compacte, mesurée tant qu'on y est. */
  const compactWidth = useRef(0)
  // Un champ vide (message envoyé, texte effacé) repart toujours en compact.
  const isExpanded = isWide && value !== ""

  return {
    isExpanded,
    /** À appeler quand le texte change, avec le champ (qui a déjà son nouveau texte). */
    measure(field: HTMLTextAreaElement) {
      if (!isExpanded) compactWidth.current = fieldContentWidth(field)
      setIsWide(!fitsOnOneLine(field, field.value, compactWidth.current))
    },
  }
}
