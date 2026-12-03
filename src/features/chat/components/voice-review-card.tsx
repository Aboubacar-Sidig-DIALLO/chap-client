"use client"

import { motion } from "motion/react"
import { blur, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { VoiceDraftBadge } from "./voice-draft-badge"
import { VoiceScrubber, type VoiceScrubberProps } from "./voice-scrubber"

interface VoiceReviewCardProps extends VoiceScrubberProps {
  isPlaying: boolean
  /** « Reprendre » est proposé : la consigne le rappelle (sur mobile, le bouton n'a pas de texte). */
  canResume?: boolean
  /** Retrouvé en revenant dans la conversation : la pastille « Vocal non envoyé » le rappelle. */
  wasKept?: boolean
}

/**
 * Au-dessus du dock : le vocal qu'on vient d'enregistrer, à réécouter avant
 * de l'envoyer (voir `VoiceScrubber`), ou à reprendre pour y ajouter la suite.
 */
export function VoiceReviewCard({ isPlaying, canResume = false, wasKept = false, ...scrubber }: VoiceReviewCardProps) {
  const unfold = useTempoTransition(transition.disclosure)

  return (
    <motion.div
      key="review"
      initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
      animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
      exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
      transition={unfold}
      className="overflow-hidden"
    >
      {/* Au-dessus de l'orbe, qui dépasse de la barre : la marge lui laisse sa place. */}
      <div className="mb-14 flex flex-col gap-2 rounded-3xl border bg-background/95 px-4 pt-3 pb-2.5 shadow-sm backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          {wasKept && <VoiceDraftBadge />}
          <p className="min-w-0 truncate text-xs font-medium text-muted-foreground">
            {isPlaying
              ? "Réécoute en cours…"
              : wasKept
                ? "Réécoutez-le, envoyez-le ou supprimez-le"
                : canResume
                  ? "Réécoutez votre vocal · reprenez-le pour ajouter la suite"
                  : "Réécoutez votre vocal avant de l'envoyer"}
          </p>
        </div>
        <VoiceScrubber {...scrubber} />
      </div>
    </motion.div>
  )
}
