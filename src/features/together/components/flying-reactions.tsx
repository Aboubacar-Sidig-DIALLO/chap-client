"use client"

import { motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"
import { REACTION_FLIGHT_MS } from "../lib/config"
import type { FlyingReaction } from "../types"

/** Un nombre stable entre 0 et 1, tiré de la clé : chaque réaction a sa trajectoire. */
function spread(key: string, salt: number) {
  let hash = salt
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return (hash % 1000) / 1000
}

/**
 * Les réactions de l'écoute ensemble : chacune s'élève depuis le bas de la
 * scène en ondulant, grandit d'un battement puis s'efface — les vôtres un peu
 * plus près du centre, celles des autres avec leur prénom. Sous « réduire
 * les animations », un simple fondu sur place.
 */
export function FlyingReactions({ reactions }: { reactions: FlyingReaction[] }) {
  const reduceMotion = useReducedMotion()

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {reactions.map((reaction) => {
        const x = reaction.isOwn ? 35 + spread(reaction.key, 7) * 30 : 10 + spread(reaction.key, 3) * 80
        const sway = (spread(reaction.key, 11) - 0.5) * 48
        const rise = 260 + spread(reaction.key, 5) * 140

        return (
          <motion.div
            key={reaction.key}
            className="absolute bottom-28 flex -translate-x-1/2 flex-col items-center gap-0.5"
            style={{ left: `${x}%` }}
            initial={{ opacity: 0, y: 0, scale: 0.5 }}
            animate={
              reduceMotion
                ? { opacity: [0, 1, 1, 0], scale: [1, 1, 1, 1] }
                : {
                    opacity: [0, 1, 1, 0],
                    y: [0, -rise * 0.25, -rise * 0.8, -rise],
                    x: [0, sway, -sway / 2, sway / 3],
                    scale: [0.5, 1.25, 1, 0.9],
                  }
            }
            transition={{ duration: REACTION_FLIGHT_MS / 1000, ease: "easeOut", times: [0, 0.15, 0.7, 1] }}
          >
            <span className="text-4xl drop-shadow-md simple:text-5xl">{reaction.emoji}</span>
            {!reaction.isOwn && (
              <span
                className={cn(
                  "max-w-28 truncate rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-medium shadow-sm backdrop-blur",
                  "simple:text-sm"
                )}
              >
                {reaction.user.name.split(" ")[0]}
              </span>
            )}
          </motion.div>
        )
      })}
    </div>
  )
}
