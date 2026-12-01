"use client"

import { Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { Spinner } from "@/components/ui/spinner"
import { useSearchShortcutLabel } from "../hooks/use-search-shortcut"
import { SEARCH_MAX_LENGTH } from "../lib/config"

interface SearchFieldProps {
  value: string
  onChange: (value: string) => void
  isSearching: boolean
  ref?: React.Ref<HTMLInputElement>
  /** Par défaut, la recherche de l'accueil (personnes et groupes publics). */
  placeholder?: string
  /** Libellé lu par les lecteurs d'écran. */
  label?: string
  /** Raccourci clavier affiché (celui de l'accueil, qui l'écoute). */
  showShortcut?: boolean
}

/**
 * Champ de recherche : celui de l'accueil (personnes et groupes publics,
 * toujours à portée de main), ou d'une fenêtre (ex. inviter dans un groupe).
 */
export function SearchField({
  value,
  onChange,
  isSearching,
  ref,
  placeholder = "Rechercher une personne ou un groupe",
  label = "Rechercher une personne ou un groupe public par son nom",
  showShortcut = true,
}: SearchFieldProps) {
  const shortcutLabel = useSearchShortcutLabel()

  return (
    <div role="search" className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted-foreground">
        {isSearching ? <Spinner size={18} /> : <HugeiconsIcon icon={Search01Icon} size={18} strokeWidth={2} />}
      </span>
      <Input
        ref={ref}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          // Échap vide d'abord la recherche ; une fenêtre ne se ferme qu'au suivant.
          if (event.key === "Escape" && value) {
            event.stopPropagation()
            onChange("")
          }
        }}
        maxLength={SEARCH_MAX_LENGTH}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        className="h-12 pr-12 pl-11 text-base md:h-10 md:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {!value && showShortcut && shortcutLabel && (
        <Kbd className="pointer-events-none absolute inset-y-0 right-3 my-auto hidden pointer-fine:inline-flex">
          {shortcutLabel}
        </Kbd>
      )}
      {value && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onChange("")}
          aria-label="Effacer la recherche"
          className="absolute inset-y-0 right-1.5 my-auto size-9 text-muted-foreground"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} />
        </Button>
      )}
    </div>
  )
}
