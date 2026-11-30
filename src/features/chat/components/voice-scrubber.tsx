"use client"

import { cn } from "@/lib/utils"
import { formatDuration } from "../lib/format"
import { Waveform } from "./waveform"

/** Pas des flèches du clavier sur la forme d'onde. */
const KEYBOARD_STEP_MS = 2000

export interface VoiceScrubberProps {
  /** Forme d'onde du vocal (amplitudes de 0 à 100). */
  levels: number[]
  /** Reçoit la progression de lecture (`--progress`, de 0 à 1), écrite sans re-rendu. */
  progressRef: React.RefObject<HTMLDivElement | null>
  currentMs: number
  durationMs: number
  /** Se place à `ratio` (de 0 à 1) de la durée. */
  onSeek: (ratio: number) => void
  /** La taille de l'onde (en grand dans l'écoute en plein écran). */
  waveformClassName?: string
  /** Ce que lit un lecteur d'écran sur le curseur. */
  label?: string
}

/**
 * Un vocal enregistré, à réécouter avant de l'envoyer : sa forme d'onde, qui
 * se colore au fil de la lecture et qu'on parcourt au doigt, à la souris ou
 * au clavier, et le temps écoulé sur sa durée.
 */
export function VoiceScrubber({
  levels,
  progressRef,
  currentMs,
  durationMs,
  onSeek,
  waveformClassName,
  label = "Position dans le vocal enregistré",
}: VoiceScrubberProps) {
  function seekFromPointer(event: React.PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    onSeek((event.clientX - bounds.left) / bounds.width)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const stepRatio = durationMs > 0 ? KEYBOARD_STEP_MS / durationMs : 0
    const position = durationMs > 0 ? currentMs / durationMs : 0
    const targets: Record<string, number> = {
      ArrowRight: position + stepRatio,
      ArrowUp: position + stepRatio,
      ArrowLeft: position - stepRatio,
      ArrowDown: position - stepRatio,
      Home: 0,
      End: 1,
    }
    const target = targets[event.key]
    if (target === undefined) return
    event.preventDefault()
    onSeek(Math.min(Math.max(target, 0), 1))
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      {/* Deux couches identiques : la couche vive est découpée selon `--progress`. */}
      <div
        ref={progressRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.round(durationMs / 1000)}
        aria-valuenow={Math.round(currentMs / 1000)}
        aria-valuetext={`${formatDuration(currentMs)} sur ${formatDuration(durationMs)}`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          seekFromPointer(event)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) seekFromPointer(event)
        }}
        onKeyDown={handleKeyDown}
        className="relative cursor-pointer touch-none rounded-sm text-voice outline-none [--progress:0] focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Waveform levels={levels} className={cn("opacity-30", waveformClassName)} />
        <Waveform
          levels={levels}
          className={cn("absolute inset-0", waveformClassName)}
          style={{ clipPath: "inset(0 calc((1 - var(--progress)) * 100%) 0 0)" }}
        />
      </div>

      <div className="flex justify-between text-[11px] font-medium text-muted-foreground tabular-nums">
        <span>{formatDuration(currentMs)}</span>
        <span>{formatDuration(durationMs)}</span>
      </div>
    </div>
  )
}
