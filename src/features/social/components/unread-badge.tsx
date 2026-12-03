"use client"

import { AnimatePresence, motion } from "motion/react"
import {
  blur,
  ReducedMotionConfig,
  scale,
  spring,
  transition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { cn } from "@/lib/utils"

/** « @ » à côté de la pastille : un message non lu vous mentionne. */
export function MentionBadge({ visible }: { visible: boolean }) {
  const pop = useTempoTransition(spring.pop)
  const swap = useTempoTransition(transition.swap)

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {visible && (
          <motion.span
            key="mention"
            initial={{ opacity: 0, scale: scale.icon }}
            animate={{ opacity: 1, scale: 1, transition: pop }}
            exit={{ opacity: 0, scale: scale.icon, transition: swap }}
            title="Vous êtes mentionné"
            className="flex size-5 shrink-0 items-center justify-center rounded-full bg-voice/15 text-xs font-bold text-voice"
          >
            <span aria-hidden>@</span>
            <span className="sr-only">Vous êtes mentionné</span>
          </motion.span>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}

/**
 * Pastille du nombre de messages non lus ; rien s'il n'y en a pas. Elle
 * apparaît et s'efface en douceur, et le nombre change sur place (un message
 * retiré par son auteur la fait redescendre, ou disparaître).
 *
 * `muted` : conversation en sourdine, la pastille compte toujours mais se
 * fait discrète (grise plutôt que colorée).
 */
export function UnreadBadge({ count, muted = false }: { count: number; muted?: boolean }) {
  const pop = useTempoTransition(spring.pop)
  const swap = useTempoTransition(transition.swap)
  const label = count > 99 ? "99+" : String(count)

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {count > 0 && (
          <motion.span
            key="badge"
            initial={{ opacity: 0, scale: scale.icon }}
            animate={{ opacity: 1, scale: 1, transition: pop }}
            exit={{ opacity: 0, scale: scale.icon, transition: swap }}
            className={cn(
              "flex h-5 min-w-5 shrink-0 items-center justify-center overflow-hidden rounded-full px-1.5 text-xs font-semibold tabular-nums transition-colors",
              muted ? "bg-foreground/10 text-muted-foreground" : "bg-voice text-voice-foreground"
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={label}
                initial={{ opacity: 0, y: 6, filter: blur.icon }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: swap }}
                exit={{ opacity: 0, y: -6, filter: blur.icon, transition: swap }}
              >
                {label}
              </motion.span>
            </AnimatePresence>
            <span className="sr-only">
              {" "}
              nouveau{count > 1 ? "x" : ""} message{count > 1 ? "s" : ""}
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}
