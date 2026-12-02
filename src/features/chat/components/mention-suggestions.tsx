"use client"

import { useEffect } from "react"
import { autoUpdate, flip, FloatingPortal, offset, shift, size, useFloating } from "@floating-ui/react"
import { AnimatePresence, motion } from "motion/react"
import { ReducedMotionConfig, scale, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import type { MentionAutocomplete } from "../hooks/use-mention-autocomplete"
import type { MentionSuggestion } from "../lib/mentions"
import { UserAvatar } from "./user-avatar"

/** Écart entre le champ et la liste, et marge gardée au bord de l'écran. */
const GAP_PX = 8

interface MentionSuggestionsProps {
  mention: MentionAutocomplete
  /** Le champ (sa bulle) : la liste s'aligne sur lui, de la même largeur. */
  anchor: HTMLElement | null
}

/**
 * La liste des membres à mentionner, au-dessus du champ (en dessous s'il n'y
 * a pas la place), par-dessus tout le reste. Le focus reste dans le champ :
 * un clic ou un toucher choisit sans le lui prendre (le clavier mobile reste
 * ouvert).
 */
export function MentionSuggestions({ mention, anchor }: MentionSuggestionsProps) {
  const enter = useTempoTransition(transition.menu)
  const { isOpen, suggestions, activeId, listboxId } = mention
  const {
    refs: { setFloating },
    floatingStyles,
    placement,
  } = useFloating({
    open: isOpen,
    elements: { reference: anchor },
    placement: "top-start",
    // Positionnée par `top` / `left` : `transform` reste libre pour l'animation.
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(GAP_PX),
      flip({ padding: GAP_PX }),
      shift({ padding: GAP_PX }),
      size({
        padding: GAP_PX,
        apply({ rects, availableHeight, elements }) {
          elements.floating.style.width = `${rects.reference.width}px`
          elements.floating.style.maxHeight = `${Math.max(availableHeight, 120)}px`
        },
      }),
    ],
  })
  const fromBelow = placement.startsWith("bottom")

  // L'option active reste visible quand on la déplace au clavier dans une longue liste.
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" })
  }, [activeId])

  return (
    <ReducedMotionConfig>
      <FloatingPortal>
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="mentions"
              ref={setFloating}
              initial={{ opacity: 0, y: fromBelow ? -6 : 6, scale: scale.menu }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: enter }}
              exit={{ opacity: 0, y: fromBelow ? -6 : 6, scale: scale.menu, transition: enter }}
              style={{ ...floatingStyles, transformOrigin: fromBelow ? "top left" : "bottom left" }}
              // Garde le focus (et le clavier mobile) dans le champ, même sur la barre de défilement.
              onMouseDown={(event) => event.preventDefault()}
              className="z-50 flex flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-lg"
            >
              <p className="shrink-0 px-3 pt-2 pb-1 text-[11px] font-medium text-muted-foreground">
                Mentionner un membre
              </p>
              <ul
                id={listboxId}
                role="listbox"
                aria-label="Membres à mentionner"
                className="max-h-60 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1"
              >
                {suggestions.map((suggestion, index) => {
                  const id = mention.optionId(suggestion)
                  return (
                    <li
                      key={suggestion.member.id}
                      id={id}
                      role="option"
                      aria-selected={id === activeId}
                      onClick={() => mention.select(suggestion.member)}
                      onPointerMove={() => mention.setActiveIndex(index)}
                      className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm transition-colors aria-selected:bg-accent aria-selected:text-accent-foreground sm:min-h-9"
                    >
                      <UserAvatar
                        size="sm"
                        user={{
                          id: suggestion.member.id,
                          name: suggestion.member.name,
                          avatarUrl: suggestion.member.image ?? undefined,
                        }}
                      />
                      <MatchedName suggestion={suggestion} />
                    </li>
                  )
                })}
              </ul>
              {/* Utile au clavier et à la souris seulement. */}
              <p className="hidden shrink-0 border-t px-3 py-1.5 text-[11px] text-muted-foreground pointer-fine:block">
                <kbd className="font-sans font-medium">↑</kbd> <kbd className="font-sans font-medium">↓</kbd> pour
                choisir · <kbd className="font-sans font-medium">Entrée</kbd> pour mentionner ·{" "}
                <kbd className="font-sans font-medium">Échap</kbd> pour fermer
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </FloatingPortal>
      {/* Annonce aux lecteurs d'écran combien de membres correspondent. */}
      <span role="status" className="sr-only">
        {isOpen && `${suggestions.length} membre${suggestions.length > 1 ? "s" : ""} à mentionner`}
      </span>
    </ReducedMotionConfig>
  )
}

/** Le nom, la partie tapée mise en valeur (« **Ab**oubacar »). */
function MatchedName({ suggestion }: { suggestion: MentionSuggestion }) {
  const { member, match } = suggestion
  if (!match) return <span className="truncate">{member.name}</span>

  return (
    <span className="truncate">
      {member.name.slice(0, match.start)}
      <span className="font-semibold text-foreground">{member.name.slice(match.start, match.end)}</span>
      <span className="text-muted-foreground">{member.name.slice(match.end)}</span>
    </span>
  )
}
