"use client"

import { PlayListIcon, StopIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import {
  blur,
  ReducedMotionConfig,
  scale,
  spring,
  transition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { Popover, PopoverContent } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { useLongPress } from "../hooks/use-long-press"
import { MAX_MOMENT_REACTIONS, type ReactionEmoji } from "../lib/config"
import { formatNameList } from "../lib/format"
import { formatMoment } from "../lib/replies"
import type { Reaction } from "../types"
import { Emoji } from "./emoji"
import { ReactionBar } from "./message-reactions"
import { MomentChip } from "./reply-quote"

/**
 * Deux réactions plus proches que cette part de la durée se partagent un
 * repère : elles se chevaucheraient sur l'onde. Réagir aussi près d'un repère
 * existant s'y joint (on retrouve aussi sa propre réaction, pour la changer).
 */
const MARKER_SPACING = 1 / 16

/** Un passage qui a fait réagir s'écoute un peu avant son moment… */
const PASSAGE_LEAD_MS = 2000
/** … et un peu après : de quoi entendre ce qui a fait réagir. */
const PASSAGE_TAIL_MS = 3000

/** Emojis différents montrés sur un repère ; au-delà, seul le total le dit. */
const MAX_MARKER_EMOJIS = 3

/** Un repère « s'allume » quand la lecture passe sur son moment. */
const ACTIVE_BEFORE_MS = 250
const ACTIVE_AFTER_MS = 1500

type MomentReaction = Reaction & { atMs: number }

function isMomentReaction(reaction: Reaction): reaction is MomentReaction {
  return reaction.atMs !== undefined
}

/** Des réactions proches, réunies sur un même repère de l'onde. */
export interface MomentMarker {
  key: string
  atMs: number
  /** Position sur l'onde, de 0 à 1. */
  ratio: number
  /** Les emojis donnés à cet endroit, du plus au moins donné. */
  emojis: ReactionEmoji[]
  count: number
  /** « Vous 🔥, Léa 😂 à 0:42 » */
  label: string
  isMine: boolean
}

/** Réactions posées sur des moments, regroupées quand elles se touchent. */
export function toMarkers(reactions: Reaction[], durationMs: number, currentUserId: string): MomentMarker[] {
  if (durationMs <= 0) return []
  const moments = reactions.filter(isMomentReaction).sort((a, b) => a.atMs - b.atMs)

  const groups: MomentReaction[][] = []
  for (const reaction of moments) {
    const group = groups.at(-1)
    if (group && (reaction.atMs - group[0].atMs) / durationMs < MARKER_SPACING) group.push(reaction)
    else groups.push([reaction])
  }

  return groups.map((group) => {
    const counts = new Map<ReactionEmoji, number>()
    for (const { emoji } of group) counts.set(emoji, (counts.get(emoji) ?? 0) + 1)
    const atMs = group[0].atMs
    const names = group.map(
      ({ user, emoji }) => `${user.id === currentUserId ? "Vous" : user.name} ${emoji}`
    )
    return {
      // Le premier moment du groupe : le repère garde son identité quand d'autres s'y joignent.
      key: String(atMs),
      atMs,
      ratio: Math.min(atMs / durationMs, 1),
      emojis: [...counts].sort((a, b) => b[1] - a[1]).map(([emoji]) => emoji),
      count: group.length,
      label: `${formatNameList(names, 3)} ${formatMoment(atMs)}`,
      isMine: group.some(({ user }) => user.id === currentUserId),
    }
  })
}

/**
 * Le moment visé par un appui sur l'onde, rapproché du repère voisin s'il y
 * en a un (le sien d'abord) : on rejoint ce passage au lieu d'en créer un
 * presque identique, et l'on retrouve sa réaction pour la changer ou la retirer.
 */
export function snapToMoment(
  ms: number,
  reactions: Reaction[],
  durationMs: number,
  currentUserId: string
) {
  const reach = durationMs * MARKER_SPACING
  const nearest = (items: MomentReaction[]) =>
    items
      .filter((item) => Math.abs(item.atMs - ms) < reach)
      .sort((a, b) => Math.abs(a.atMs - ms) - Math.abs(b.atMs - ms))[0]?.atMs

  const moments = reactions.filter(isMomentReaction)
  return nearest(moments.filter((item) => item.user.id === currentUserId)) ?? nearest(moments) ?? ms
}

/** Un passage à écouter autour d'un ou plusieurs repères. */
export interface Passage {
  startMs: number
  endMs: number
  /** Les repères qu'il contient. */
  markerKeys: string[]
}

/** Les passages qui ont fait réagir, fusionnés quand ils se chevauchent. */
export function toPassages(markers: MomentMarker[], durationMs: number): Passage[] {
  const passages: Passage[] = []
  for (const marker of markers) {
    const startMs = Math.max(marker.atMs - PASSAGE_LEAD_MS, 0)
    const endMs = Math.min(marker.atMs + PASSAGE_TAIL_MS, durationMs)
    const previous = passages.at(-1)
    if (previous && startMs <= previous.endMs) {
      previous.endMs = Math.max(previous.endMs, endMs)
      previous.markerKeys.push(marker.key)
    } else {
      passages.push({ startMs, endMs, markerKeys: [marker.key] })
    }
  }
  return passages
}

/** La lecture passe-t-elle sur ce repère en ce moment ? */
export function isMarkerActive(marker: MomentMarker, currentMs: number) {
  return currentMs >= marker.atMs - ACTIVE_BEFORE_MS && currentMs <= marker.atMs + ACTIVE_AFTER_MS
}

interface MomentMenuProps {
  /** Le moment visé (ms) ; `null` : menu fermé. */
  atMs: number | null
  onClose: () => void
  /** Point de l'onde où le menu s'accroche. */
  anchor: React.RefObject<HTMLElement | null>
  /** Ma réaction, si j'en ai déjà posé une sur ce moment-là (la même la retire). */
  selected?: ReactionEmoji
  /** Plafond de moments atteint : on ne peut que changer ou retirer les siens. */
  isFull: boolean
  onReact: (emoji: ReactionEmoji) => void
}

/** Sur un passage du vocal : y réagir (« 🔥 à 0:42 »), changer ou retirer sa réaction. */
export function MomentMenu({ atMs, onClose, anchor, selected, isFull, onReact }: MomentMenuProps) {
  const isBlocked = isFull && selected === undefined

  return (
    <Popover open={atMs !== null} onOpenChange={(open) => !open && onClose()}>
      <PopoverContent
        anchor={anchor}
        side="top"
        sideOffset={10}
        aria-label={atMs === null ? undefined : `Réagir au passage ${formatMoment(atMs)}`}
        className="flex w-auto max-w-72 flex-col rounded-3xl p-1 shadow-lg"
      >
        {atMs !== null && (
          <>
            <p className="flex items-center justify-center gap-1.5 px-3 pt-1.5 pb-1 text-[11px] font-medium text-muted-foreground">
              {selected ? "Votre réaction ici" : "Réagir à ce passage"}
              <MomentChip atMs={atMs} />
            </p>
            {isBlocked ? (
              <p role="status" className="px-4 pt-1 pb-3 text-center text-xs text-muted-foreground">
                Vous avez déjà réagi à {MAX_MOMENT_REACTIONS} passages de ce vocal. Retirez-en un
                pour en marquer un autre.
              </p>
            ) : (
              <>
                <ReactionBar selected={selected} onSelect={onReact} />
                {selected && (
                  <p className="px-3 pt-0.5 pb-1.5 text-center text-[11px] text-muted-foreground">
                    Touchez {selected} à nouveau pour la retirer
                  </p>
                )}
              </>
            )}
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

/** Centré sur son moment ; aux bords, le repère reste dans la carte au lieu de déborder. */
function markerAlignment(ratio: number) {
  if (ratio < 0.08) return "translate-x-0"
  if (ratio > 0.92) return "-translate-x-full"
  return "-translate-x-1/2"
}

interface MomentMarkersProps {
  markers: MomentMarker[]
  /** Position de lecture : le repère survolé par la lecture s'anime. */
  currentMs: number
  isPlaying: boolean
  /** Le passage en cours d'écoute (ses repères sont mis en avant). */
  passage: Passage | null
  /** Écoute le passage autour de ce repère. */
  onListen: (marker: MomentMarker) => void
  /**
   * Réagit, soi aussi, à ce même moment (clic droit, appui long). Absent pour
   * l'auteur du vocal : il voit les réactions et les écoute, sans y réagir.
   */
  onReactAt?: (atMs: number) => void
}

/**
 * Au-dessus de l'onde, chaque passage qui a fait réagir, avec ses emojis
 * (« 🔥😂 2 à 0:42 ») : un appui fait écouter ce passage ; pour un
 * destinataire, clic droit ou appui long : y réagir aussi.
 */
export function MomentMarkers({
  markers,
  currentMs,
  isPlaying,
  passage,
  onListen,
  onReactAt,
}: MomentMarkersProps) {
  const pop = useTempoTransition(spring.pop)
  const popOut = useTempoTransition(transition.popOut)
  const resize = useTempoTransition(spring.height)

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {markers.length > 0 && (
          <motion.ul
            key="markers"
            aria-label="Passages qui ont fait réagir"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1, transition: resize }}
            exit={{ height: 0, opacity: 0, transition: resize }}
            className="relative"
          >
            {/* Hauteur réservée : les repères sont placés en absolu, au-dessus de leur moment. */}
            <li aria-hidden className="h-6" />
            <AnimatePresence initial={false}>
              {markers.map((marker) => (
                <motion.li
                  key={marker.key}
                  initial={{ opacity: 0, scale: scale.icon, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0, transition: pop }}
                  exit={{ opacity: 0, scale: scale.icon, transition: popOut }}
                  className={cn("absolute bottom-0.5", markerAlignment(marker.ratio))}
                  style={{ left: `${marker.ratio * 100}%` }}
                >
                  <MarkerButton
                    marker={marker}
                    isActive={isPlaying && isMarkerActive(marker, currentMs)}
                    isInPassage={passage?.markerKeys.includes(marker.key) ?? false}
                    onListen={() => onListen(marker)}
                    onReactAt={onReactAt && (() => onReactAt(marker.atMs))}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}

interface MarkerButtonProps {
  marker: MomentMarker
  /** La lecture passe sur ce moment : le repère rebondit. */
  isActive: boolean
  /** Ce repère appartient au passage écouté. */
  isInPassage: boolean
  onListen: () => void
  onReactAt?: () => void
}

function MarkerButton({ marker, isActive, isInPassage, onListen, onReactAt }: MarkerButtonProps) {
  const bounce = useTempoTransition(spring.bounce)
  const longPress = useLongPress(() => onReactAt?.())
  const shown = marker.emojis.slice(0, MAX_MARKER_EMOJIS)

  return (
    <motion.button
      type="button"
      {...(onReactAt && longPress)}
      onClick={onListen}
      onContextMenu={(event) => {
        if (!onReactAt) return
        longPress.onContextMenu(event)
        // Clic droit : réagir au même passage plutôt que le menu du navigateur.
        event.preventDefault()
        event.stopPropagation()
        onReactAt()
      }}
      // L'appui long du message (son menu) ne s'en mêle pas.
      onPointerDown={(event) => {
        event.stopPropagation()
        if (onReactAt) longPress.onPointerDown(event)
      }}
      animate={{ scale: isActive ? 1.25 : 1, y: isActive ? -3 : 0, transition: bounce }}
      aria-label={`${marker.label}. Écouter ce passage`}
      title={`${marker.label} — écouter`}
      className={cn(
        "relative flex h-5 items-center gap-0.5 rounded-full py-px pr-1 pl-0.5 outline-none transition-[background-color,box-shadow] [-webkit-touch-callout:none]",
        "focus-visible:ring-2 focus-visible:ring-current/40 pointer-fine:hover:bg-current/10",
        (isActive || isInPassage) && "bg-current/15 shadow-xs"
      )}
    >
      {/* Les emojis se chevauchent, comme des avatars : chacun reste lisible. */}
      <span className="flex items-center -space-x-1.5">
        {shown.map((emoji, index) => (
          <span key={emoji} className="relative drop-shadow-xs" style={{ zIndex: shown.length - index }}>
            <Emoji emoji={emoji} size={15} />
          </span>
        ))}
      </span>
      {marker.count > 1 && (
        <span className="text-[10px] leading-none font-semibold tabular-nums">{marker.count}</span>
      )}
      {/* Ma réaction en fait partie : un point sous le repère. */}
      {marker.isMine && (
        <span
          aria-hidden
          className="absolute -bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-current"
        />
      )}
    </motion.button>
  )
}

interface MomentsReelButtonProps {
  /** Nombre de passages qui ont fait réagir. */
  count: number
  /** Écoute enchaînée en cours : où l'on en est (1 à `count`). */
  position: number | null
  onStart: () => void
  onStop: () => void
}

/**
 * « Écouter les moments » : les passages qui ont fait réagir, enchaînés l'un
 * après l'autre — pour l'auteur, l'essentiel de ce qui a touché, en quelques secondes.
 */
export function MomentsReelButton({ count, position, onStart, onStop }: MomentsReelButtonProps) {
  const swap = useTempoTransition(transition.swap)
  const isRunning = position !== null

  return (
    <ReducedMotionConfig>
      <button
        type="button"
        onClick={isRunning ? onStop : onStart}
        aria-label={
          isRunning
            ? `Arrêter l'écoute des moments (passage ${position} sur ${count})`
            : `Écouter les ${count} passages qui ont fait réagir`
        }
        title={isRunning ? "Arrêter" : "Écouter les passages qui ont fait réagir"}
        aria-pressed={isRunning}
        className={cn(
          "press -mx-0.5 flex h-5 shrink-0 items-center gap-1 rounded-full px-1.5 text-[11px] font-semibold tabular-nums outline-none transition-[background-color,opacity]",
          "focus-visible:ring-2 focus-visible:ring-current/40",
          isRunning ? "bg-current/20" : "bg-current/10 opacity-90 hover:bg-current/15 hover:opacity-100"
        )}
      >
        <span className="relative inline-flex">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={isRunning ? "stop" : "reel"}
              className="inline-flex"
              initial={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
              exit={{ opacity: 0, scale: scale.icon, filter: blur.icon, transition: swap }}
            >
              <HugeiconsIcon icon={isRunning ? StopIcon : PlayListIcon} size={12} strokeWidth={2.2} aria-hidden />
            </motion.span>
          </AnimatePresence>
        </span>
        {isRunning ? `${position}/${count}` : count}
      </button>
    </ReducedMotionConfig>
  )
}
