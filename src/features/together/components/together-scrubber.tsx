"use client"

import { useEffect, useRef, useState } from "react"
import { Waveform } from "@/features/chat/components/waveform"
import { formatDuration } from "@/features/chat/lib/format"
import { cn } from "@/lib/utils"
import { SCRUB_COMMIT_DELAY_MS, SCRUB_KEY_STEP_MS, SCRUB_PENDING_MS } from "../lib/config"

interface TogetherScrubberProps {
  /** Forme d'onde du vocal (amplitudes de 0 à 100). */
  levels: number[]
  /** Reçoit la progression partagée (`--progress`, de 0 à 1), écrite sans re-rendu. */
  progressRef: React.RefObject<HTMLDivElement | null>
  positionMs: number
  durationMs: number
  /** Change à chaque nouvelle horloge partagée : le déplacement demandé est arrivé. */
  clockKey: string
  /** Place le vocal pour tous ; absent : on suit l'écoute sans la piloter. */
  onSeek?: (atMs: number) => void
}

/**
 * L'onde de l'écoute ensemble, qui avance au même rythme chez tous. Celui
 * qui pilote l'écoute la parcourt au doigt, à la souris ou au clavier : le
 * geste se prévisualise chez lui, et un seul déplacement part au relâcher —
 * les autres ne subissent pas chaque pixel du glissé.
 */
export function TogetherScrubber({
  levels,
  progressRef,
  positionMs,
  durationMs,
  clockKey,
  onSeek,
}: TogetherScrubberProps) {
  /** Position visée : pendant le geste, puis le temps que le serveur la confirme. */
  const [targetMs, setTargetMs] = useState<number | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [confirmedClockKey, setConfirmedClockKey] = useState(clockKey)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  // La nouvelle horloge est arrivée : la position partagée reprend la main.
  if (clockKey !== confirmedClockKey) {
    setConfirmedClockKey(clockKey)
    if (!isDragging) setTargetMs(null)
  }

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const clamp = (ms: number) => Math.min(Math.max(ms, 0), durationMs)

  function msAt(event: React.PointerEvent<HTMLElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    return clamp(((event.clientX - bounds.left) / bounds.width) * durationMs)
  }

  function commit(atMs: number) {
    if (!onSeek) return
    onSeek(atMs)
    setTargetMs(atMs)
    // Refusé ou perdu : on ne reste pas figé sur une position qui n'arrivera pas.
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setTargetMs(null), SCRUB_PENDING_MS)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const base = targetMs ?? positionMs
    const targets: Record<string, number> = {
      ArrowLeft: base - SCRUB_KEY_STEP_MS,
      ArrowDown: base - SCRUB_KEY_STEP_MS,
      ArrowRight: base + SCRUB_KEY_STEP_MS,
      ArrowUp: base + SCRUB_KEY_STEP_MS,
      Home: 0,
      End: durationMs,
    }
    const target = targets[event.key]
    if (target === undefined) return
    event.preventDefault()
    const next = clamp(target)
    setTargetMs(next)
    // Plusieurs appuis rapides : un seul saut pour tous, une fois posé.
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => commit(next), SCRUB_COMMIT_DELAY_MS)
  }

  const shownMs = targetMs ?? positionMs
  const canSeek = onSeek !== undefined && durationMs > 0
  // `--scrub` prend le pas sur la progression partagée tant qu'une position est visée.
  const scrubStyle =
    targetMs === null ? undefined : ({ "--scrub": Math.min(targetMs / durationMs, 1) } as React.CSSProperties)

  const sliderProps = canSeek
    ? {
        role: "slider",
        tabIndex: 0,
        "aria-label": "Position dans le vocal, pour tous",
        "aria-valuemin": 0,
        "aria-valuemax": Math.round(durationMs / 1000),
        "aria-valuenow": Math.round(shownMs / 1000),
        "aria-valuetext": `${formatDuration(shownMs)} sur ${formatDuration(durationMs)}`,
        onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          clearTimeout(timerRef.current)
          setIsDragging(true)
          setTargetMs(msAt(event))
        },
        onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) setTargetMs(msAt(event))
        },
        onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => {
          if (!isDragging) return
          setIsDragging(false)
          commit(msAt(event))
        },
        onPointerCancel: () => {
          setIsDragging(false)
          setTargetMs(null)
        },
        onKeyDown: handleKeyDown,
      }
    : {}

  return (
    <div className="w-full max-w-sm">
      <div
        ref={progressRef}
        {...sliderProps}
        data-dragging={isDragging || undefined}
        className={cn(
          "group/scrub relative text-voice [--progress:0]",
          canSeek &&
            "-my-2 cursor-pointer touch-none rounded-md py-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        )}
      >
        <div className="relative" style={scrubStyle}>
          <Waveform levels={levels} className="h-10 opacity-25" />
          <Waveform
            levels={levels}
            className="absolute inset-0 h-10"
            style={{ clipPath: "inset(0 calc((1 - var(--scrub, var(--progress))) * 100%) 0 0)" }}
          />
          {/* La tête de lecture : visible au survol, au focus et pendant le geste — signe qu'on peut la déplacer. */}
          {canSeek && (
            <span
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-[calc(var(--scrub,var(--progress))*100%)] size-3.5 -translate-1/2 scale-75 rounded-full bg-voice opacity-0 shadow-md ring-2 ring-background transition-[opacity,scale] duration-200 ease-out group-hover/scrub:scale-100 group-hover/scrub:opacity-100 group-focus-visible/scrub:scale-100 group-focus-visible/scrub:opacity-100 group-data-dragging/scrub:scale-125 group-data-dragging/scrub:opacity-100 motion-reduce:transition-none"
            />
          )}
        </div>
      </div>

      <div className="mt-1.5 flex justify-between text-xs font-medium text-muted-foreground tabular-nums simple:text-sm">
        <span className={cn("transition-colors", targetMs !== null && "text-voice")}>{formatDuration(shownMs)}</span>
        <span>{formatDuration(durationMs)}</span>
      </div>
    </div>
  )
}
