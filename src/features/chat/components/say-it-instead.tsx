"use client"

import { Cancel01Icon, KeyboardIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { AnimateIcon } from "@animate-ui/react/icons"
import { blur, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Cancel01 } from "@/components/animate-ui/icons/hugeicons/cancel-01"
import { Mic } from "@/components/animate-ui/icons/hugeicons/mic"
import { cn } from "@/lib/utils"

/** Petit bouton rond des deux barres (cible de 32 px, cohérente avec la réponse en préparation). */
const ROUND_ACTION_CLASS =
  "press grid size-8 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/50"

interface SayItInsteadNudgeProps {
  isShown: boolean
  /** Bascule vers l'orbe, le texte mis de côté. */
  onAccept: () => void
  /** Refus volontaire : on continue d'écrire, la suggestion ne reviendra pas pour ce message. */
  onDismiss: () => void
}

/**
 * Quand le message s'allonge : « Le dire plutôt ? », en pastille flottante
 * juste au-dessus du compositeur.
 *
 * Elle flotte (position absolue, à placer dans un parent `relative`) au lieu
 * de prendre place dans la colonne : son apparition ne déplace ni le champ ni
 * la consigne du dessous, rien ne saute ni ne se chevauche. Discrète (une
 * pastille, pas une alerte), annoncée poliment aux lecteurs d'écran, et
 * retirée d'un geste.
 */
export function SayItInsteadNudge({ isShown, onAccept, onDismiss }: SayItInsteadNudgeProps) {
  const swap = useTempoTransition(transition.swap)

  return (
    // Toujours présente : la région annonce la suggestion quand elle apparaît.
    // Elle laisse passer les clics vers les messages, sauf sur la pastille elle-même.
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 bottom-full z-10 flex justify-center px-4 pb-2"
    >
      <AnimatePresence initial={false}>
        {isShown && (
          <motion.div
            key="say-it-instead"
            // Elle monte du champ, à peine agrandie : le geste vient d'en bas, comme la voix.
            initial={{ opacity: 0, y: 8, scale: 0.96, filter: blur.icon }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)", transition: swap }}
            exit={{ opacity: 0, y: 8, scale: 0.96, filter: blur.icon, transition: swap }}
            className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-voice/20 bg-background/90 p-1 shadow-lg shadow-voice/15 backdrop-blur-md"
          >
            <AnimateIcon animateOnHover animateOnTap asChild>
              <button
                type="button"
                onClick={onAccept}
                aria-label="Le dire plutôt ? Passer au message vocal, votre texte reste de côté"
                className="press inline-flex h-8 items-center gap-2 rounded-full bg-voice/10 pr-3.5 pl-1 text-xs font-medium text-voice outline-none hover:bg-voice/15 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {/* La pastille de l'orbe, en miniature ; le micro se balance à l'apparition, puis au survol. */}
                <span aria-hidden className="grid size-6 place-items-center rounded-full bg-voice text-voice-foreground">
                  <Mic size={13} animation="wiggle" animate="wiggle" />
                </span>
                Le dire plutôt ?
              </button>
            </AnimateIcon>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Non merci, continuer à écrire"
              title="Continuer à écrire"
              className={cn(ROUND_ACTION_CLASS, "text-muted-foreground hover:bg-muted hover:text-foreground")}
            >
              <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2.5} aria-hidden />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

interface WrittenAsideBarProps {
  text: string
  /** Revenir au clavier, le texte dans le champ (absent si l'écrit n'est plus permis). */
  onResume?: () => void
  /** Écarter le texte : on ne garde que ce qu'on dira. */
  onDiscard: () => void
}

/**
 * Au-dessus de l'orbe : le texte mis de côté, à relire en parlant. On le
 * reprend au clavier d'un geste, ou on l'écarte ; il s'efface de lui-même une
 * fois le vocal envoyé.
 */
export function WrittenAsideBar({ text, onResume, onDiscard }: WrittenAsideBarProps) {
  return (
    <section
      aria-label="Votre texte, gardé de côté"
      className="flex items-start gap-2 rounded-2xl border bg-background/95 py-1.5 pr-1 pl-1.5 text-xs shadow-xs backdrop-blur"
    >
      <span aria-hidden className="w-[3px] shrink-0 self-stretch rounded-full bg-voice" />
      <div className="min-w-0 flex-1 py-0.5">
        <p role="status" className="font-semibold text-voice">
          Votre texte, pour vous guider
        </p>
        {/* Un long texte défile dans sa case : l'orbe reste à sa place. */}
        <p className="scrollbar-subtle max-h-[4.5rem] overflow-y-auto break-words whitespace-pre-line text-muted-foreground">
          {text}
        </p>
      </div>
      {onResume && (
        <button
          type="button"
          onClick={onResume}
          aria-label="Reprendre l'écrit"
          title="Reprendre l'écrit"
          className={cn(ROUND_ACTION_CLASS, "text-muted-foreground hover:bg-muted hover:text-foreground")}
        >
          <HugeiconsIcon icon={KeyboardIcon} size={16} strokeWidth={2} aria-hidden />
        </button>
      )}
      <AnimateIcon animateOnHover animateOnTap asChild>
        <button
          type="button"
          onClick={onDiscard}
          aria-label="Effacer le texte"
          title="Effacer le texte"
          className={cn(ROUND_ACTION_CLASS, "text-muted-foreground hover:bg-muted hover:text-foreground")}
        >
          <Cancel01 size={16} />
        </button>
      </AnimateIcon>
    </section>
  )
}
