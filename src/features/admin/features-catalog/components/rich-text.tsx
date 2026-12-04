import { Fragment } from "react"

/** `code` ou **gras**, et le texte entre les deux. */
const TOKEN = /(`[^`]+`|\*\*[^*]+\*\*)/g

/**
 * Le texte d'une fiche : `code` entre accents graves, **gras** entre doubles
 * astérisques. Rien d'autre n'est interprété (pas de HTML) : le texte vient
 * du serveur, mais n'a pas à pouvoir injecter quoi que ce soit.
 */
export function RichText({ text }: { text: string }) {
  const parts = text.split(TOKEN)
  return parts.map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.85em] break-words text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}
