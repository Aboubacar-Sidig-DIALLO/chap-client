"use client"

import { AnimatePresence, motion } from "motion/react"
import { Cancel01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { blur, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { cn } from "@/lib/utils"

/** Couleur d'une option une fois armée : celle qu'elle donne au message. */
export type SendOptionTone = "read" | "priority" | "voice"

/**
 * Une option du prochain envoi (vue unique, important, écouter ensemble).
 * Leur logique (qui exclut quoi) reste au compositeur ; outils et pastilles
 * ne font que l'afficher.
 */
export interface SendOption {
  id: string
  /** Nom court : « Vue unique ». */
  label: string
  /** Ce qu'elle fait, en une ligne. */
  description: string
  icon: React.ReactNode
  tone: SendOptionTone
  pressed: boolean
  onPressedChange: (pressed: boolean) => void
}

/** Pastille d'icône pleine, une fois l'option armée. */
export const SEND_OPTION_SOLID_CLASS: Record<SendOptionTone, string> = {
  read: "bg-read text-white",
  priority: "bg-priority text-priority-foreground",
  voice: "bg-voice text-voice-foreground",
}

const CHIP_CLASS: Record<SendOptionTone, string> = {
  read: "border-read/30 bg-read/10 text-read",
  priority: "border-priority/30 bg-priority/10 text-priority",
  voice: "border-voice/30 bg-voice/10 text-voice",
}

/**
 * Au-dessus de la saisie comme de l'orbe : les options armées pour le
 * prochain envoi, chacune retirée d'un geste. Ce qui va se passer reste
 * visible, sans rouvrir les outils.
 */
export function ArmedSendOptions({ options }: { options: SendOption[] }) {
  const swap = useTempoTransition(transition.swap)
  const armed = options.filter((option) => option.pressed)

  return (
    <AnimatePresence initial={false}>
      {armed.length > 0 && (
        <motion.ul
          key="armed-options"
          aria-label="Options du prochain envoi"
          initial={{ opacity: 0, y: 6, filter: blur.icon }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: swap }}
          exit={{ opacity: 0, y: 6, filter: blur.icon, transition: swap }}
          className="flex flex-wrap justify-center gap-1.5 pb-2"
        >
          {armed.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                onClick={() => option.onPressedChange(false)}
                aria-label={`Retirer l'option « ${option.label} »`}
                className={cn(
                  "press inline-flex h-9 items-center gap-1.5 rounded-full border pr-1 pl-2.5 text-xs font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:h-8",
                  CHIP_CLASS[option.tone]
                )}
              >
                <span aria-hidden className="inline-flex [&_svg]:size-3.5">
                  {option.icon}
                </span>
                {option.label}
                <span aria-hidden className="grid size-6 place-items-center rounded-full hover:bg-current/10">
                  <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2.5} />
                </span>
              </button>
            </li>
          ))}
        </motion.ul>
      )}
    </AnimatePresence>
  )
}
