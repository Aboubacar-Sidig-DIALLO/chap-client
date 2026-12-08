"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ArrowExpand01Icon, SmilePlusIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { AnimateIcon } from "@animate-ui/react/icons"
import {
  blur,
  ReducedMotionConfig,
  scale,
  transition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { Pause } from "@/components/animate-ui/icons/hugeicons/pause"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { cn } from "@/lib/utils"
import { useAudioPlayer } from "../hooks/use-audio-player"
import { useHoldStill } from "../hooks/use-hold-still"
import { getAttachmentUrl } from "../lib/attachments"
import { WAVEFORM_BARS } from "../lib/config"
import { formatDuration } from "../lib/format"
import { toListenMarks } from "../lib/listen-marks"
import { canAddMoment, canReact, findReaction } from "../lib/reactions"
import { formatMoment, voiceOf } from "../lib/replies"
import type { Attachment, ChatMessage } from "../types"
import { useImmersivePlayer } from "./immersive-player"
import { ImportantBadge } from "./important-flag"
import { ListenerMarks } from "./listener-marks"
import { getListenState, LISTEN_TONE, ListenStatus } from "./listen-status"
import { useReactions } from "./message-actions"
import { PlaybackRateButton } from "./playback-rate-button"
import { PodcastStartTarget } from "./podcast-start-choice"
import {
  type MomentMarker,
  MomentMarkers,
  MomentMenu,
  MomentsReelButton,
  type Passage,
  snapToMoment,
  toMarkers,
  toPassages,
} from "./voice-moments"
import { useVoicePlayback } from "./voice-playback"
import { Waveform } from "./waveform"

/** Pas des flèches du clavier sur la forme d'onde. */
const KEYBOARD_STEP_MS = 5000

/** Onde de remplacement pour un fichier audio sans forme d'onde enregistrée. */
const PLACEHOLDER_WAVEFORM = Array.from({ length: WAVEFORM_BARS }, (_, index) =>
  Math.round(40 + 30 * Math.sin(index * 0.9) * Math.cos(index * 0.35))
)

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

interface VoiceMessageProps {
  attachment: Attachment
  message: ChatMessage
  isOwn: boolean
}

/**
 * Lecteur d'un message vocal (ou d'un fichier audio) : lecture/pause, onde qui
 * se colore au fil de la lecture, déplacement au clic ou au clavier, vitesse
 * commune à la conversation, et accusé « écouté ».
 */
export function VoiceMessage({ attachment, message, isOwn }: VoiceMessageProps) {
  const playback = useVoicePlayback()
  const reactions = useReactions()
  const immersive = useImmersivePlayer()
  const containerRef = useRef<HTMLDivElement>(null)
  const momentAnchorRef = useRef<HTMLSpanElement>(null)
  const momentHintId = useId()
  /** Le passage visé par le menu « moment » (ms) ; `null` : menu fermé. */
  const [moment, setMoment] = useState<number | null>(null)
  /**
   * Écoute de passages qui ont fait réagir : un seul (appui sur un repère) ou
   * tous, enchaînés. La lecture saute de l'un à l'autre, puis s'arrête.
   */
  const [reel, setReel] = useState<{ passages: Passage[]; index: number } | null>(null)
  const {
    audioProps,
    progressRef,
    isPlaying,
    currentMs,
    durationMs,
    play,
    pause,
    toggle,
    seek,
    seekTo,
    getPositionMs,
    skip,
  } = useAudioPlayer({
    knownDurationMs: attachment.voice?.durationMs,
    // Entamé lors d'une visite précédente : la lecture reprend là où elle s'était arrêtée.
    initialPositionMs: playback.getResumePositionMs(message, attachment.voice?.durationMs ?? 0),
    rate: playback.rate,
    onPlay: (element) => playback.handlePlay(attachment.id, element),
    onPause: () => {
      playback.handlePause(attachment.id)
      setReel(null)
    },
    onEnded: () => {
      playback.handleEnded(attachment.id)
      setReel(null)
    },
    onProgress: (ratio) => {
      playback.handleProgress(attachment.id, ratio)
      followReel(ratio * durationMs)
    },
  })

  // Le coordinateur peut lancer ce vocal (enchaînement), le mettre en pause,
  // le placer sur un passage cité, ou dire où en est l'écoute (réponse à un passage).
  const { register } = playback
  useEffect(
    () =>
      register(attachment.id, {
        play,
        pause,
        seekTo,
        getPositionMs,
        reveal: () =>
          containerRef.current?.scrollIntoView({
            block: "nearest",
            behavior: prefersReducedMotion() ? "instant" : "smooth",
          }),
      }),
    [register, attachment.id, play, pause, seekTo, getPositionMs]
  )

  // Les passages d'un vocal arrivé au serveur, jamais d'un simple fichier audio
  // (sans durée connue d'avance). Tous voient les réactions et écoutent leurs
  // passages ; seuls les destinataires y réagissent, jamais l'auteur.
  const hasMoments =
    message.status === "sent" &&
    voiceOf(message) !== null &&
    attachment.voice !== undefined &&
    reactions !== null
  const currentUserId = reactions?.currentUserId ?? ""
  const canReactToMoments = hasMoments && reactions.canReact && canReact(message, currentUserId)
  const markers = hasMoments ? toMarkers(message.reactions, durationMs, currentUserId) : []
  const passage = reel ? reel.passages[reel.index] : null

  /** Ouvre le menu « moment » sur ce passage (le lecteur s'y place). */
  function openMoment(ms: number) {
    const clamped = Math.round(Math.min(Math.max(ms, 0), durationMs))
    const atMs = snapToMoment(clamped, message.reactions, durationMs, currentUserId)
    setReel(null)
    seekTo(atMs)
    setMoment(atMs)
  }

  /** Écoute ces passages l'un après l'autre, puis s'arrête. */
  function listenTo(passages: Passage[]) {
    if (passages.length === 0) return
    seekTo(passages[0].startMs)
    setReel({ passages, index: 0 })
    play()
  }

  /** La lecture atteint la fin du passage : au suivant, ou c'est fini. */
  function followReel(positionMs: number) {
    if (!reel || positionMs < reel.passages[reel.index].endMs) return
    const next = reel.index + 1
    if (next < reel.passages.length) {
      seekTo(reel.passages[next].startMs)
      setReel({ ...reel, index: next })
    } else {
      pause()
    }
  }

  function listenToMarker(marker: MomentMarker) {
    listenTo(toPassages([marker], durationMs))
  }

  // Se déplacer soi-même met fin à l'écoute des passages.
  function moveTo(move: () => void) {
    setReel(null)
    move()
  }

  function ratioAt(clientX: number, element: HTMLElement) {
    const bounds = element.getBoundingClientRect()
    return Math.min(Math.max((clientX - bounds.left) / bounds.width, 0), 1)
  }

  // Maintenir le doigt (ou la souris) sur l'onde : glisser jusqu'au passage, y rester.
  const hold = useHoldStill(({ clientX, pointerId }) => {
    const slider = progressRef.current
    if (!slider) return
    if (slider.hasPointerCapture(pointerId)) slider.releasePointerCapture(pointerId)
    openMoment(ratioAt(clientX, slider) * durationMs)
  })

  const levels = attachment.voice?.waveform.length
    ? attachment.voice.waveform
    : PLACEHOLDER_WAVEFORM
  const hasStarted = isPlaying || currentMs > 0
  const isUnheard = playback.isUnheard(message)
  // Vocal envoyé : la carte prend la couleur de son écoute (en attente, en écoute, écouté).
  const isSent = isOwn && message.status === "sent"
  const liveListeners = isSent ? playback.getLiveListeners(message.id) : []
  const listenState = isSent
    ? getListenState(liveListeners, message.listenedBy, message.listenProgress)
    : null
  // Petit groupe : sur l'onde, où chacun en est (entre amis, ou en grand groupe, l'accusé suffit).
  const listenMarks =
    isSent && playback.showListenerMarks
      ? toListenMarks(message.listenProgress, message.listenedBy, liveListeners)
      : []
  const tone = listenState ? LISTEN_TONE[listenState.kind] : undefined

  function seekFromPointer(event: React.PointerEvent<HTMLDivElement>) {
    seek(ratioAt(event.clientX, event.currentTarget))
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const actions: Record<string, () => void> = {
      ArrowRight: () => moveTo(() => skip(KEYBOARD_STEP_MS)),
      ArrowUp: () => moveTo(() => skip(KEYBOARD_STEP_MS)),
      ArrowLeft: () => moveTo(() => skip(-KEYBOARD_STEP_MS)),
      ArrowDown: () => moveTo(() => skip(-KEYBOARD_STEP_MS)),
      Home: () => moveTo(() => seek(0)),
      End: () => moveTo(() => seek(1)),
      " ": toggle,
      // Au clavier : réagir au passage où l'on est.
      ...(canReactToMoments && { Enter: () => openMoment(currentMs) }),
    }
    const action = actions[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }

  return (
    <div
      ref={containerRef}
      data-variant={isOwn ? "own" : "other"}
      data-listen={tone}
      className={cn(
        "relative flex w-64 max-w-full scroll-my-24 items-center gap-2.5 rounded-2xl py-2 pr-3 pl-2 simple:w-72 simple:gap-3",
        isOwn ? "rounded-br-md" : "rounded-bl-md bg-muted",
        // En cours d'envoi ou en échec : la bulle neutre de l'expéditeur.
        isOwn && (tone ? "listen-card" : "bg-primary text-primary-foreground"),
        // Important : une place pour sa pastille ; reçu, une teinte qui le détache des autres.
        message.important && "mt-3",
        message.important && !isOwn && "bg-priority/8 ring-1 ring-priority/25 ring-inset"
      )}
    >
      {/* Sur le bord haut, du côté de son auteur ; elle s'efface à demi une fois écouté. */}
      {message.important && (
        <ImportantBadge
          className={cn(
            "absolute -top-2.5 transition-opacity duration-500",
            isOwn ? "right-3" : "left-3",
            !isOwn && !isUnheard && "opacity-70"
          )}
        />
      )}
      <audio src={getAttachmentUrl(attachment)} {...audioProps} />
      {/* Mode podcast : pendant le choix du vocal de départ, toute la bulle devient « Commencer ici ». */}
      <PodcastStartTarget attachmentId={attachment.id} />

      <PlayButton
        isPlaying={isPlaying}
        resumeAtMs={currentMs}
        isOwn={isOwn}
        isUnheard={isUnheard}
        isToned={tone !== undefined}
        onToggle={toggle}
      />

      <div className="min-w-0 flex-1">
        <MomentMarkers
          markers={markers}
          currentMs={currentMs}
          isPlaying={isPlaying}
          passage={passage}
          onListen={listenToMarker}
          onReactAt={canReactToMoments ? openMoment : undefined}
        />

        {canReactToMoments && (
          <span id={momentHintId} hidden>
            Entrée ou appui maintenu : réagir à ce passage
          </span>
        )}
        {/* Deux couches identiques : la couche vive est découpée selon `--progress`. */}
        <div
          ref={progressRef}
          role="slider"
          tabIndex={0}
          aria-label="Position de lecture"
          aria-describedby={canReactToMoments ? momentHintId : undefined}
          aria-keyshortcuts={canReactToMoments ? "Enter" : undefined}
          aria-valuemin={0}
          aria-valuemax={Math.round(durationMs / 1000)}
          aria-valuenow={Math.round(currentMs / 1000)}
          aria-valuetext={`${formatDuration(currentMs)} sur ${formatDuration(durationMs)}`}
          title={canReactToMoments ? "Maintenez sur un passage pour y réagir" : undefined}
          onPointerDown={(event) => {
            // L'appui long du message (son menu) ne s'en mêle pas : ici, on vise un passage.
            if (hasMoments) event.stopPropagation()
            setReel(null)
            event.currentTarget.setPointerCapture(event.pointerId)
            seekFromPointer(event)
            if (canReactToMoments) hold.onPointerDown(event)
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              seekFromPointer(event)
              if (canReactToMoments) hold.onPointerMove(event)
            }
          }}
          onPointerUp={hold.onPointerUp}
          onPointerCancel={hold.onPointerCancel}
          onContextMenu={(event) => {
            if (!canReactToMoments) return
            // Clic droit à la souris ; au doigt, l'appui maintenu s'en charge déjà.
            event.preventDefault()
            event.stopPropagation()
            openMoment(ratioAt(event.clientX, event.currentTarget) * durationMs)
          }}
          onKeyDown={handleKeyDown}
          className="relative cursor-pointer touch-none rounded-sm outline-none [--progress:0] [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-current/40"
        >
          <Waveform levels={levels} className="opacity-35" />
          <Waveform
            levels={levels}
            className="absolute inset-0"
            style={{ clipPath: "inset(0 calc((1 - var(--progress)) * 100%) 0 0)" }}
          />
          {/* Le passage en cours d'écoute, éclairé sur l'onde. */}
          {passage && durationMs > 0 && (
            <span
              aria-hidden
              className="pointer-events-none absolute -inset-y-1 rounded-md bg-current/12 transition-[left,width] duration-300 ease-out motion-reduce:transition-none"
              style={{
                left: `${(passage.startMs / durationMs) * 100}%`,
                width: `${((passage.endMs - passage.startMs) / durationMs) * 100}%`,
              }}
            />
          )}
          {/* Le passage visé, marqué sur l'onde le temps du menu ; le menu s'y accroche. */}
          <span
            ref={momentAnchorRef}
            aria-hidden
            className={cn(
              "pointer-events-none absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-current transition-opacity",
              moment === null ? "opacity-0" : "opacity-100"
            )}
            style={{ left: `${durationMs > 0 ? ((moment ?? 0) / durationMs) * 100 : 0}%` }}
          />
        </div>

        <ListenerMarks marks={listenMarks} durationMs={durationMs} />

        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums simple:text-sm">
          {isUnheard && (
            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-read" />
          )}
          {/* Avant la lecture : la durée totale ; pendant : la position, à laquelle on peut réagir. */}
          {canReactToMoments && hasStarted ? (
            <button
              type="button"
              onClick={() => openMoment(currentMs)}
              aria-label={`Réagir au passage ${formatMoment(currentMs)}`}
              className="-mx-1 flex items-center gap-0.5 rounded-full px-1 opacity-80 outline-none transition-[opacity,background-color] hover:bg-current/10 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-current/40"
            >
              {formatDuration(currentMs)}
              <HugeiconsIcon icon={SmilePlusIcon} size={11} strokeWidth={2} aria-hidden />
            </button>
          ) : (
            <span className="opacity-80">
              {formatDuration(hasStarted ? currentMs : durationMs)}
            </span>
          )}
          {isUnheard && <span className="sr-only">Pas encore écouté</span>}

          {/* Plusieurs passages ont fait réagir : les écouter à la suite. */}
          {markers.length > 1 && (
            <MomentsReelButton
              count={markers.length}
              position={reel && reel.passages.length > 1 ? reel.index + 1 : null}
              onStart={() => listenTo(toPassages(markers, durationMs))}
              onStop={pause}
            />
          )}

          {/* L'accusé d'écoute n'a de sens qu'une fois le vocal parti. */}
          {listenState && <ListenStatus state={listenState} />}

          <span className="ml-auto flex items-center gap-1.5">
            <PlaybackRateButton
              rate={playback.rate}
              onClick={playback.cycleRate}
              className={cn(
                "min-w-9 px-1.5 py-px text-[11px] focus-visible:ring-current/40 simple:hidden",
                tone ? "bg-tone/15" : isOwn ? "bg-primary-foreground/15" : "bg-foreground/10"
              )}
            />
            {/* Écouter vraiment : la vue plein écran, sans le reste de la conversation. */}
            {immersive && (
              <button
                type="button"
                onClick={() => immersive.open(attachment.id)}
                aria-label="Écouter en plein écran"
                title="Écouter en plein écran"
                className="-mr-1 grid size-6 shrink-0 place-items-center rounded-full opacity-70 outline-none simple:hidden transition-[opacity,background-color] hover:bg-current/10 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-current/40"
              >
                <HugeiconsIcon icon={ArrowExpand01Icon} size={13} strokeWidth={2.2} aria-hidden />
              </button>
            )}
          </span>
        </div>
      </div>

      {canReactToMoments && reactions && (
        <MomentMenu
          atMs={moment}
          onClose={() => setMoment(null)}
          anchor={momentAnchorRef}
          selected={
            moment === null ? undefined : findReaction(message.reactions, currentUserId, moment)?.emoji
          }
          isFull={!canAddMoment(message.reactions, currentUserId)}
          onReact={(emoji) => {
            if (moment !== null) reactions.react(message, emoji, moment)
            setMoment(null)
          }}
        />
      )}
    </div>
  )
}

interface PlayButtonProps {
  isPlaying: boolean
  /** Position d'où repartira la lecture (ms) : au-delà de 0, le bouton annonce une reprise. */
  resumeAtMs: number
  isOwn: boolean
  /** Vocal reçu pas encore écouté : le bouton prend la couleur d'accent. */
  isUnheard: boolean
  /** Dans une carte teintée par son état d'écoute (`listen-card`) : il en prend la couleur. */
  isToned: boolean
  onToggle: () => void
}

/** Lecture ↔ pause, échangés sur place (Animate UI, `recipes/swap.md`). */
function PlayButton({ isPlaying, resumeAtMs, isOwn, isUnheard, isToned, onToggle }: PlayButtonProps) {
  const swap = useTempoTransition(transition.swap)
  const label = isPlaying
    ? "Mettre en pause"
    : resumeAtMs > 0
      ? `Reprendre l'écoute à ${formatDuration(resumeAtMs)}`
      : "Écouter le message vocal"

  return (
    <AnimateIcon animateOnHover animateOnTap asChild>
      <button
        type="button"
        onClick={onToggle}
        aria-label={label}
        title={label}
        className={cn(
          "press grid size-10 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/50 simple:size-14 simple:[&_svg]:size-6",
          isToned
            ? "bg-tone text-background shadow-sm"
            : isOwn
              ? "bg-primary-foreground text-primary"
              : isUnheard
                ? "bg-read text-white"
                : "bg-primary text-primary-foreground"
        )}
      >
        <ReducedMotionConfig>
          <span className="relative inline-flex">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={isPlaying ? "pause" : "play"}
                className="inline-flex"
                initial={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
                exit={{ opacity: 0, scale: scale.icon, filter: blur.icon, transition: swap }}
              >
                {isPlaying ? (
                  <Pause size={16} fill="currentColor" />
                ) : (
                  <Play size={16} fill="currentColor" className="translate-x-px" />
                )}
              </motion.span>
            </AnimatePresence>
          </span>
        </ReducedMotionConfig>
      </button>
    </AnimateIcon>
  )
}
