"use client"

import { useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowDown01Icon, CallRinging02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ReducedMotionConfig, spring, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { ScheduledCallTicket } from "@/features/social/components/scheduled-call-ticket"
import { useCallCountdown } from "@/features/social/hooks/use-call-countdown"
import { socialApi } from "@/features/social/lib/api"
import type { ConversationScheduledCall } from "@/features/chat/types"
import { useCall } from "./call-provider"

interface ScheduledCallBannerProps {
  groupId: string
  /** L'appel prévu du groupe ; `null` : aucun (le rappel se replie). */
  scheduledCall: ConversationScheduledCall | null
  /** Son auteur, le propriétaire ou un administrateur : il peut l'annuler d'ici. */
  canCancel: boolean
}

/**
 * Le rappel de l'appel prévu, en tête de la conversation du groupe. En y
 * entrant, on voit le billet entier : l'heure, et le temps qui reste en
 * grand. On peut le réduire en une ligne pour lire les messages ; dans les
 * dix dernières minutes, il se rouvre de lui-même et reste ouvert, jusqu'à
 * « Rejoindre ».
 */
export function ScheduledCallBanner({ groupId, scheduledCall, canCancel }: ScheduledCallBannerProps) {
  const height = useTempoTransition(spring.height)
  const fade = useTempoTransition(transition.fade)

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {scheduledCall && (
          <motion.div
            key="scheduled-call"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1, transition: { height, opacity: fade } }}
            exit={{ height: 0, opacity: 0, transition: { height, opacity: fade } }}
            className="shrink-0 overflow-hidden border-b"
          >
            {/* Une nouvelle heure repart d'un rappel neuf, ouvert. */}
            <ScheduledCallReminder key={scheduledCall.at} groupId={groupId} call={scheduledCall} canCancel={canCancel} />
          </motion.div>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}

function ScheduledCallReminder({
  groupId,
  call,
  canCancel,
}: {
  groupId: string
  call: ConversationScheduledCall
  canCancel: boolean
}) {
  const { join } = useCall()
  const { phase } = useCallCountdown(call.at)
  const [isCollapsed, setIsCollapsed] = useState(false)
  // Dans les dix dernières minutes, le rappel s'impose : il s'ouvre et ne se réduit plus.
  const isExpanded = !isCollapsed || phase !== "later"

  return (
    <AutoHeight>
      <Swap swapKey={isExpanded ? "ticket" : "bar"}>
        {isExpanded ? (
          <div className="bg-linear-to-b from-voice/10 to-voice/0 px-4 py-3">
            <div className="mx-auto w-full max-w-md">
              <ScheduledCallTicket
                at={call.at}
                by={call.by}
                title={call.title}
                description={call.description}
                voice={call.voice}
                onCancel={canCancel ? () => socialApi.cancelScheduledGroupCall(groupId) : undefined}
                onJoin={join}
                onCollapse={phase === "later" ? () => setIsCollapsed(true) : undefined}
              />
            </div>
          </div>
        ) : (
          <CollapsedReminder call={call} onExpand={() => setIsCollapsed(false)} />
        )}
      </Swap>
    </AutoHeight>
  )
}

/** Le rappel réduit : une ligne, le sujet, l'heure et le temps qui reste ; la toucher rouvre le billet. */
function CollapsedReminder({ call, onExpand }: { call: ConversationScheduledCall; onExpand: () => void }) {
  const { countdown, time } = useCallCountdown(call.at)
  const name = call.title ?? "Appel prévu"

  return (
    <button
      type="button"
      onClick={onExpand}
      aria-label={`${name}, ${time} : afficher le rappel`}
      className="flex w-full items-center gap-3 bg-voice/5 px-4 py-2 text-left outline-none transition-colors hover:bg-voice/10 focus-visible:bg-voice/10"
    >
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-xl bg-voice/12 text-voice">
        <HugeiconsIcon icon={CallRinging02Icon} size={16} strokeWidth={2} />
      </span>
      <span aria-hidden className="min-w-0 flex-1 text-sm">
        <span className="block truncate font-medium">{name}</span>
        <span className="block truncate text-xs text-muted-foreground first-letter:uppercase">{time}</span>
      </span>
      <span aria-hidden className="shrink-0 rounded-full bg-voice/12 px-2.5 py-1 text-xs font-semibold text-voice tabular-nums">
        dans {countdown}
      </span>
      <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={2} aria-hidden className="shrink-0 text-muted-foreground" />
    </button>
  )
}
