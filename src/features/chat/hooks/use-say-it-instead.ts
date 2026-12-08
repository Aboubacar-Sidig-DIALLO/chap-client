"use client"

import { useState } from "react"
import { countVisualLines, isLongMessage } from "../lib/say-it-instead"

interface UseSayItInsteadOptions {
  /** Le texte en cours d'écriture. */
  value: string
  /** La voix est-elle une vraie alternative ici (vocaux permis, pas de fichiers joints…) ? */
  isAvailable: boolean
}

/**
 * « Et si vous le disiez ? » : tant qu'un message écrit dépasse quelques
 * lignes, une suggestion propose de le dire. Elle suit le texte (raccourci,
 * elle s'efface ; rallongé, elle revient) jusqu'à ce qu'on la refuse : alors
 * elle se tait pour ce message. Un champ vidé (message envoyé, effacé) ouvre
 * un nouveau message.
 *
 * L'accepter met le texte de côté (`aside`) : il reste lisible au-dessus de
 * l'orbe, comme un pense-bête, et revient dans le champ si l'on retourne au
 * clavier. Rien n'est jamais perdu, rien n'est imposé.
 */
export function useSayItInstead({ value, isAvailable }: UseSayItInsteadOptions) {
  /** Refusée pour ce message (la croix, ou le retour à l'écrit après l'avoir acceptée). */
  const [isDeclined, setIsDeclined] = useState(false)
  /** Lignes affichées par le champ, mesurées à chaque frappe (`measure`). */
  const [lines, setLines] = useState(1)
  /** Le texte mis de côté pour le dire ; `null` s'il n'y en a pas. */
  const [aside, setAside] = useState<string | null>(null)

  // Nouveau message (champ vidé) : la suggestion pourra de nouveau se proposer.
  // Calculé pendant le rendu, sans effet.
  if (isDeclined && value.trim() === "") setIsDeclined(false)

  return {
    isShown: !isDeclined && isAvailable && isLongMessage(value, lines),
    aside,
    /** À appeler à chaque saisie, avec le champ (qui a déjà son nouveau texte). */
    measure(field: HTMLTextAreaElement) {
      setLines(countVisualLines(field))
    },
    /** « Non merci » : on continue d'écrire, sans plus être sollicité pour ce message. */
    decline() {
      setIsDeclined(true)
    },
    /** « Le dire plutôt » : le texte passe de côté (l'appelant vide le champ). */
    putAside(text: string) {
      setAside(text)
    },
    /**
     * Retour au clavier : rend le texte mis de côté (le champ le reprend tel
     * quel). Revenir à l'écrit vaut refus : la suggestion ne se remontre pas.
     */
    takeAside() {
      if (aside !== null) setIsDeclined(true)
      setAside(null)
      return aside
    },
    /** Le texte a été dit (vocal envoyé) ou écarté : le pense-bête disparaît. */
    dropAside() {
      setAside(null)
    },
  }
}
