"use client"

import { AnimatePresence, motion } from "motion/react"
import { AlertCircleIcon, Cancel01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { blur, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import type { ScheduledFailure } from "../types"
import { ScheduleArmedBar } from "./schedule-armed-bar"
import { useSchedule } from "./schedule-provider"
import { ScheduledTray } from "./scheduled-tray"

/**
 * Composant: ScheduleStack
 * Rôle: au-dessus de la saisie, ce que l'envoi programmé a à dire — un
 * message qui n'a pas pu partir, ceux qui attendent, et l'heure armée pour
 * le prochain envoi. Chacun entre et sort en douceur.
 */
export function ScheduleStack() {
  const { messages, failure, dismissFailure, armedAt, error, disarm } = useSchedule()
  const swap = useTempoTransition(transition.swap)
  const motionProps = {
    initial: { opacity: 0, y: 6, filter: blur.icon },
    animate: { opacity: 1, y: 0, filter: "blur(0px)", transition: swap },
    exit: { opacity: 0, y: 6, filter: blur.icon, transition: swap },
    className: "flex pb-2",
  }

  return (
    <AnimatePresence initial={false}>
      {failure && (
        <motion.div key="failure" {...motionProps}>
          <FailureNotice failure={failure} onDismiss={dismissFailure} />
        </motion.div>
      )}
      {messages.length > 0 && (
        <motion.div key="tray" {...motionProps}>
          <ScheduledTray messages={messages} />
        </motion.div>
      )}
      {armedAt && (
        <motion.div key="armed" {...motionProps} className="flex flex-col pb-2">
          <ScheduleArmedBar armedAt={armedAt} error={error} onDisarm={disarm} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function FailureNotice({ failure, onDismiss }: { failure: ScheduledFailure; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="flex w-full items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 py-1.5 pr-1 pl-2.5 text-xs text-destructive"
    >
      <HugeiconsIcon icon={AlertCircleIcon} size={16} strokeWidth={2} aria-hidden className="shrink-0" />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">Un message programmé n&apos;est pas parti.</span> {failure.error}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fermer"
        className="press grid size-8 shrink-0 place-items-center rounded-full outline-none hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} aria-hidden />
      </button>
    </div>
  )
}
