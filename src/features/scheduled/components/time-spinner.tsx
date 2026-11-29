"use client"

import { useState } from "react"
import { AnimatePresence, motion, type Variants } from "motion/react"
import { ArrowDown01Icon, ArrowUp01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { blur, spring, useTempoTransition } from "@animate-ui/react/utils/motion"

type Direction = 1 | -1

/** Plus tard : le nouveau chiffre monte d'en dessous ; plus tôt : il descend d'au-dessus. */
const DIGIT_VARIANTS: Variants = {
  enter: (direction: Direction) => ({ y: `${direction * 60}%`, opacity: 0, filter: blur.icon }),
  center: { y: "0%", opacity: 1, filter: "blur(0px)" },
  exit: (direction: Direction) => ({ y: `${direction * -60}%`, opacity: 0, filter: blur.icon }),
}

interface TimeSpinnerProps {
  /** « Heure », « Minutes » : nom accessible et libellés des flèches. */
  label: string
  value: number
  /** Plus grande valeur affichée (23 heures, 59 minutes). */
  max: number
  /** Avance (1) ou recule (-1) d'un cran ; le parent reporte sur le jour au-delà de minuit. */
  onStep: (by: Direction) => void
}

/**
 * Composant: TimeSpinner
 * Rôle: une molette compacte (heures ou minutes) — flèches à la souris ou au
 * doigt, ↑ ↓ au clavier ; le chiffre défile dans le sens du changement.
 */
export function TimeSpinner({ label, value, max, onStep }: TimeSpinnerProps) {
  const [direction, setDirection] = useState<Direction>(1)
  const number = useTempoTransition(spring.number)
  const display = String(value).padStart(2, "0")

  function shift(by: Direction) {
    setDirection(by)
    onStep(by)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const by = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : null
    if (!by) return
    event.preventDefault()
    shift(by)
  }

  return (
    <div className="flex flex-col items-center">
      <SpinnerArrow icon={ArrowUp01Icon} label={`${label} : plus tard`} onClick={() => shift(1)} />
      <div
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuetext={display}
        onKeyDown={handleKeyDown}
        className="relative grid h-10 w-14 place-items-center overflow-hidden rounded-xl text-2xl font-semibold tabular-nums outline-none focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.span
            key={display}
            custom={direction}
            variants={DIGIT_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={number}
          >
            {display}
          </motion.span>
        </AnimatePresence>
      </div>
      <SpinnerArrow icon={ArrowDown01Icon} label={`${label} : plus tôt`} onClick={() => shift(-1)} />
    </div>
  )
}

/** Hors tabulation : au clavier, les flèches ↑ ↓ de la molette font la même chose. */
function SpinnerArrow({ icon, label, onClick }: { icon: IconSvgElement; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      onClick={onClick}
      className="press grid h-6 w-14 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground"
    >
      <HugeiconsIcon icon={icon} size={16} strokeWidth={2} aria-hidden />
    </button>
  )
}
