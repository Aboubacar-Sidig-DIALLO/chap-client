"use client"

import { useEffect, useEffectEvent } from "react"
import { PodcastIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { blur, ReducedMotionConfig, scale, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { Reveal } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { formatTime } from "../lib/format"
import { formatPodcastPlan } from "../lib/podcast"
import { useVoicePlayback } from "./voice-playback"

/**
 * Choisir le vocal de départ d'un épisode, directement dans la conversation :
 * elle défile déjà, montre l'ordre, le contexte et chaque vocal — une liste à
 * part ne tiendrait pas avec 30 vocaux. Le bandeau sous l'en-tête dit quoi
 * faire ; chaque vocal propose « Commencer ici ». Échap ou « Annuler » en sortent.
 */
export function PodcastStartBanner() {
  const { isChoosingPodcastStart, cancelChoosingPodcastStart } = useVoicePlayback()

  // Échap : on renonce, comme pour une fenêtre.
  const cancel = useEffectEvent(cancelChoosingPodcastStart)
  useEffect(() => {
    if (!isChoosingPodcastStart) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [isChoosingPodcastStart])

  return (
    <Reveal show={isChoosingPodcastStart}>
      <div
        role="status"
        className="flex items-center gap-3 border-b bg-read/8 px-3 py-2 sm:px-4 md:px-6"
      >
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-read/15 text-read">
          <HugeiconsIcon icon={PodcastIcon} size={16} strokeWidth={2} />
        </span>
        <p className="min-w-0 flex-1 text-sm text-pretty">
          <span className="font-medium">Touchez le vocal par lequel commencer.</span>{" "}
          <span className="text-muted-foreground">L’épisode ira jusqu’au dernier.</span>
        </p>
        <Button variant="ghost" size="sm" onClick={cancelChoosingPodcastStart} className="shrink-0 rounded-full">
          Annuler
        </Button>
      </div>
    </Reveal>
  )
}

interface PodcastStartTargetProps {
  attachmentId: string
}

/**
 * Posé sur un vocal pendant le choix : toute la bulle devient « Commencer
 * ici », avec ce qu'il restera à écouter (« 5 vocaux · 2 min »). À placer
 * dans la bulle (positionnée), par-dessus ses commandes.
 */
export function PodcastStartTarget({ attachmentId }: PodcastStartTargetProps) {
  const { isChoosingPodcastStart, voices, startPodcast, podcastPlanFrom } = useVoicePlayback()
  const appear = useTempoTransition(transition.swap)
  // Hors du choix, rien à calculer : chaque vocal de la conversation porte ce composant.
  const item = isChoosingPodcastStart ? voices.find((voice) => voice.attachmentId === attachmentId) : undefined
  const plan = item ? podcastPlanFrom(attachmentId) : null

  return (
    <ReducedMotionConfig>
      <AnimatePresence>
        {item && plan && (
          <motion.button
            key="podcast-start"
            type="button"
            onClick={() => startPodcast("beginning", attachmentId)}
            aria-label={`Commencer l'épisode à ce vocal de ${item.message.author.name}, ${formatTime(item.message.createdAt)} : ${formatPodcastPlan(plan)}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: appear }}
            exit={{ opacity: 0, transition: appear }}
            className="group absolute inset-0 z-20 grid place-items-center rounded-[inherit] bg-background/55 ring-2 ring-read/60 outline-none backdrop-blur-[2px] transition-colors hover:bg-background/40 focus-visible:ring-[3px] focus-visible:ring-read"
          >
            <motion.span
              initial={{ scale: scale.action, filter: blur.icon }}
              animate={{ scale: 1, filter: "blur(0px)", transition: appear }}
              className="flex items-center gap-2 rounded-full bg-read py-1.5 pr-3.5 pl-1.5 text-sm font-medium text-white shadow-lg shadow-read/30 transition-transform group-active:scale-95"
            >
              <span className="grid size-6 place-items-center rounded-full bg-white/20">
                <Play size={11} fill="currentColor" className="translate-x-px" />
              </span>
              Commencer ici
              {/* Ce qu'il restera : assez court pour tenir dans la bulle. */}
              <span className="font-normal tabular-nums opacity-80">
                · {plan.count === 1 ? "le dernier" : `${plan.count} vocaux`}
              </span>
            </motion.span>
          </motion.button>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}
