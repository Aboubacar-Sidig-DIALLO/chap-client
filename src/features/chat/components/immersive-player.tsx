"use client"

import { createContext, use, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, type PanInfo } from "motion/react"
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  GoBackward10SecIcon,
  GoForward10SecIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { ReducedMotionConfig, spring, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Pause } from "@/components/animate-ui/icons/hugeicons/pause"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { formatTime } from "../lib/format"
import { ImportantBadge } from "./important-flag"
import { PlaybackRateButton } from "./playback-rate-button"
import { UserAvatar } from "./user-avatar"
import { VoiceHalo } from "./voice-halo"
import { type PlayerControls, useVoicePlayback, type VoiceItem } from "./voice-playback"
import { VoiceScrubber } from "./voice-scrubber"

/** Un glissement assez long (px) ou assez vif (px/s) change de vocal, ou ferme la vue. */
const SWIPE_DISTANCE = 80
const SWIPE_VELOCITY = 500
/** Les sauts des boutons ⟲ / ⟳. */
const SKIP_MS = 10_000

/** Sens du dernier changement de vocal : l'ancien part d'un côté, le nouveau arrive de l'autre. */
type Direction = 1 | -1

const ImmersivePlayerContext = createContext<{ open: (attachmentId: string) => void } | null>(null)

/** Ouvre l'écoute en plein écran d'un vocal ; `null` hors d'une conversation. */
export function useImmersivePlayer() {
  return use(ImmersivePlayerContext)
}

/**
 * L'écoute en plein écran, pour toute la conversation (dans
 * `VoicePlaybackProvider`). Elle ne lit rien elle-même : elle pilote le
 * lecteur du vocal dans la conversation, si bien que l'accusé « écouté »,
 * la progression, la vitesse, le mini-lecteur et l'enchaînement restent les
 * mêmes, vue ouverte ou fermée.
 */
export function ImmersivePlayerProvider({ children }: { children: React.ReactNode }) {
  const playback = useVoicePlayback()
  const [attachmentId, setAttachmentId] = useState<string | null>(null)
  const [direction, setDirection] = useState<Direction>(1)

  // Lecture enchaînée : quand un autre vocal se met à jouer, la vue le suit.
  const playingId = playback.nowPlaying?.isPlaying ? playback.nowPlaying.attachmentId : null
  const [seenPlayingId, setSeenPlayingId] = useState(playingId)
  if (playingId !== seenPlayingId) {
    setSeenPlayingId(playingId)
    if (attachmentId && playingId && playingId !== attachmentId) {
      setDirection(1)
      setAttachmentId(playingId)
    }
  }

  function open(id: string) {
    setAttachmentId(id)
    // Ouverte pour écouter : la lecture démarre, dans le geste (le navigateur l'exige).
    const { nowPlaying } = playback
    if (nowPlaying?.attachmentId !== id || !nowPlaying.isPlaying) playback.getPlayer(id)?.play()
  }

  return (
    <ImmersivePlayerContext value={{ open }}>
      {children}
      <ImmersivePlayer
        attachmentId={attachmentId}
        direction={direction}
        onNavigate={(target, towards) => {
          setDirection(towards)
          // Le précédent s'arrête ; le suivant démarre, dans le geste.
          if (attachmentId) playback.getPlayer(attachmentId)?.pause()
          setAttachmentId(target.attachmentId)
          playback.getPlayer(target.attachmentId)?.play()
        }}
        onClose={() => setAttachmentId(null)}
      />
    </ImmersivePlayerContext>
  )
}

interface ImmersivePlayerProps {
  /** Le vocal affiché ; `null` : vue fermée. */
  attachmentId: string | null
  direction: Direction
  /** Passe à un autre vocal (glissement, flèches), dans ce sens. */
  onNavigate: (target: VoiceItem, direction: Direction) => void
  onClose: () => void
}

/**
 * La vue immersive : l'avatar de celui qui parle, qui respire avec sa voix,
 * la grande onde à parcourir, le temps, et rien d'autre. On glisse vers la
 * gauche pour le vocal suivant (vers la droite pour le précédent), vers le
 * bas pour revenir à la conversation ; au clavier, ← → et Échap.
 */
function ImmersivePlayer({ attachmentId, direction, onNavigate, onClose }: ImmersivePlayerProps) {
  const { voices } = useVoicePlayback()

  // Disparu (expiré, retiré), le vocal n'est plus trouvé : la vue se ferme d'elle-même.
  const index = attachmentId ? voices.findIndex((voice) => voice.attachmentId === attachmentId) : -1
  const item = index === -1 ? undefined : voices[index]
  const previous = index > 0 ? voices[index - 1] : undefined
  const next = index !== -1 ? voices[index + 1] : undefined

  // Gardé le temps de l'animation de fermeture (le vocal reste affiché pendant qu'il s'en va).
  const [lastItem, setLastItem] = useState(item)
  if (item && item.attachmentId !== lastItem?.attachmentId) setLastItem(item)
  const shown = item ?? lastItem

  function goTo(target: VoiceItem | undefined, towards: Direction) {
    if (target) onNavigate(target, towards)
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    // Déjà traité (l'onde se parcourt aux flèches) : rien de plus.
    if (event.defaultPrevented) return
    if (event.key === "ArrowLeft") goTo(previous, -1)
    else if (event.key === "ArrowRight") goTo(next, 1)
    else return
    event.preventDefault()
  }

  return (
    <Dialog.Root open={item !== undefined} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Popup
          from="bottom"
          onKeyDown={handleKeyDown}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-background outline-none"
        >
          {shown && (
            <ImmersiveContent
              item={shown}
              position={index + 1}
              count={voices.length}
              direction={direction}
              previous={previous}
              next={next}
              onPrevious={() => goTo(previous, -1)}
              onNext={() => goTo(next, 1)}
              onClose={onClose}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

interface ImmersiveContentProps {
  item: VoiceItem
  /** « Vocal 2 sur 5 » */
  position: number
  count: number
  direction: Direction
  previous?: VoiceItem
  next?: VoiceItem
  onPrevious: () => void
  onNext: () => void
  onClose: () => void
}

function ImmersiveContent({
  item,
  position,
  count,
  direction,
  previous,
  next,
  onPrevious,
  onNext,
  onClose,
}: ImmersiveContentProps) {
  const playback = useVoicePlayback()
  const slide = useTempoTransition(spring.entrance)
  const { message, attachmentId } = item
  const attachment = message.attachments.find((candidate) => candidate.id === attachmentId)
  const durationMs = attachment?.voice?.durationMs ?? 0
  const player = playback.getPlayer(attachmentId)
  const isPlaying = playback.nowPlaying?.attachmentId === attachmentId && playback.nowPlaying.isPlaying
  const { progressRef, currentMs } = useLivePosition(player, durationMs)

  function handleDragEnd(_event: unknown, { offset, velocity }: PanInfo) {
    const isHorizontal = Math.abs(offset.x) > Math.abs(offset.y)
    const isSwipe = (distance: number, speed: number) =>
      Math.abs(distance) > SWIPE_DISTANCE || Math.abs(speed) > SWIPE_VELOCITY
    if (isHorizontal && isSwipe(offset.x, velocity.x)) {
      if (offset.x < 0) onNext()
      else onPrevious()
    } else if (!isHorizontal && offset.y > 0 && isSwipe(offset.y, velocity.y)) {
      onClose()
    }
  }

  return (
    <ReducedMotionConfig>
      {/* La lueur de la voix, derrière tout le reste. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,color-mix(in_oklch,var(--voice)_20%,transparent),transparent_65%)]"
      />

      <div className="relative flex flex-1 flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center justify-between gap-3">
          <Dialog.Close
            aria-label="Revenir à la conversation"
            className="grid size-11 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <HugeiconsIcon icon={ArrowDown01Icon} size={22} strokeWidth={2} />
          </Dialog.Close>
          {count > 1 && (
            <span className="text-sm text-muted-foreground tabular-nums">
              Vocal {position} sur {count}
            </span>
          )}
          <PlaybackRateButton rate={playback.rate} onClick={playback.cycleRate} className="min-w-11 px-2.5 py-1 text-xs" />
        </header>

        {/* La scène : on la fait glisser pour changer de vocal, ou vers le bas pour fermer. */}
        <div className="relative flex flex-1 items-center justify-center gap-2">
          <SideButton icon={ArrowLeft01Icon} label="Vocal précédent" disabled={!previous} onClick={onPrevious} />

          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            <motion.div
              key={attachmentId}
              custom={direction}
              initial={{ opacity: 0, x: `${direction * 30}%` }}
              animate={{ opacity: 1, x: 0, transition: slide }}
              exit={{ opacity: 0, x: `${direction * -30}%`, transition: slide }}
              drag
              dragDirectionLock
              dragSnapToOrigin
              dragElastic={0.5}
              dragConstraints={{ top: 0, right: 0, bottom: 0, left: 0 }}
              onDragEnd={handleDragEnd}
              className="flex min-w-0 flex-1 cursor-grab touch-none flex-col items-center gap-6 py-6 text-center select-none active:cursor-grabbing"
            >
              {message.important && <ImportantBadge />}
              {/* L'avatar de celui qui parle, que les ondes de sa voix entourent. */}
              <VoiceHalo size={168} tone="voice" getLevel={isPlaying ? playback.getLevel : undefined} isBreathing={!isPlaying}>
                <UserAvatar
                  aria-hidden
                  user={message.author}
                  className="size-40 *:data-[slot=avatar-fallback]:text-5xl *:data-[slot=avatar-fallback]:font-semibold"
                />
              </VoiceHalo>
              <div className="min-w-0 max-w-full space-y-1">
                <Dialog.Title className="truncate text-2xl font-semibold tracking-tight">{message.author.name}</Dialog.Title>
                <Dialog.Description className="text-sm text-muted-foreground">
                  Vocal envoyé à {formatTime(message.createdAt)}
                </Dialog.Description>
              </div>
            </motion.div>
          </AnimatePresence>

          <SideButton icon={ArrowRight01Icon} label="Vocal suivant" disabled={!next} onClick={onNext} />
        </div>

        <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
          <VoiceScrubber
            levels={attachment?.voice?.waveform ?? []}
            progressRef={progressRef}
            currentMs={currentMs}
            durationMs={durationMs}
            onSeek={(ratio) => player?.seekTo(ratio * durationMs)}
            waveformClassName="h-20 gap-1 sm:h-24"
            label={`Position dans le vocal de ${message.author.name}`}
          />

          <div className="flex items-center justify-center gap-6">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reculer de 10 secondes"
              onClick={() => player?.seekTo(Math.max(0, player.getPositionMs() - SKIP_MS))}
              className="size-12 rounded-full text-muted-foreground"
            >
              <HugeiconsIcon icon={GoBackward10SecIcon} size={26} strokeWidth={1.8} />
            </Button>

            <button
              type="button"
              onClick={() => (isPlaying ? player?.pause() : player?.play())}
              aria-label={isPlaying ? "Mettre en pause" : "Écouter"}
              className="press rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <VoiceHalo size={76} tone="voice">
                {isPlaying ? (
                  <Pause size={30} fill="currentColor" />
                ) : (
                  <Play size={30} fill="currentColor" className="translate-x-0.5" />
                )}
              </VoiceHalo>
            </button>

            <Button
              variant="ghost"
              size="icon"
              aria-label="Avancer de 10 secondes"
              onClick={() => player?.seekTo(Math.min(durationMs, player.getPositionMs() + SKIP_MS))}
              className="size-12 rounded-full text-muted-foreground"
            >
              <HugeiconsIcon icon={GoForward10SecIcon} size={26} strokeWidth={1.8} />
            </Button>
          </div>

          <p aria-hidden className="text-center text-xs text-muted-foreground">
            {next ? "Glissez vers la gauche pour le vocal suivant" : "Glissez vers le bas pour revenir"}
          </p>
        </div>
      </div>
    </ReducedMotionConfig>
  )
}

/** Précédent / suivant, de part et d'autre de la scène (au doigt, on glisse plutôt). */
function SideButton({
  icon,
  label,
  disabled,
  onClick,
}: {
  icon: IconSvgElement
  label: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn("hidden size-12 shrink-0 rounded-full text-muted-foreground sm:grid", disabled && "invisible")}
    >
      <HugeiconsIcon icon={icon} size={24} strokeWidth={2} />
    </Button>
  )
}

/**
 * Où en est la lecture, lu à chaque image sur le lecteur du vocal : la
 * progression est écrite dans `--progress` sans re-rendu, le temps affiché
 * n'est mis à jour qu'à chaque nouvelle seconde.
 */
function useLivePosition(player: PlayerControls | undefined, durationMs: number) {
  const progressRef = useRef<HTMLDivElement>(null)
  const [currentMs, setCurrentMs] = useState(0)

  useEffect(() => {
    if (!player) return
    let frame = 0
    function tick() {
      const ms = player?.getPositionMs() ?? 0
      const ratio = durationMs > 0 ? Math.min(ms / durationMs, 1) : 0
      progressRef.current?.style.setProperty("--progress", String(ratio))
      setCurrentMs((previous) => (Math.floor(previous / 1000) === Math.floor(ms / 1000) ? previous : ms))
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [player, durationMs])

  return { progressRef, currentMs }
}
