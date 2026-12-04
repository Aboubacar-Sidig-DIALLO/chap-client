"use client"

import { useEffect, useEffectEvent, useRef } from "react"
import { Cancel01Icon, StopCircleIcon, Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { blur, ReducedMotionConfig, scale, spring, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Pause } from "@/components/animate-ui/icons/hugeicons/pause"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { LiveDot } from "@/features/call/components/live-dot"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { VoiceHalo } from "@/features/chat/components/voice-halo"
import { ReactionMorePicker } from "@/features/chat/components/reaction-more-picker"
import { getAttachmentUrl } from "@/features/chat/lib/attachments"
import { REACTION_EMOJIS, type ReactionEmoji } from "@/features/chat/lib/config"
import { formatDuration, formatNameList } from "@/features/chat/lib/format"
import type { ChatMessage, ChatUser } from "@/features/chat/types"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { useSyncedAudio, type SyncedStatus } from "../hooks/use-synced-audio"
import { HEARD_RATIO } from "../lib/config"
import type { TogetherListening } from "../types"
import { FlyingReactions } from "./flying-reactions"
import { TogetherIcon } from "./together-icon"
import { TogetherScrubber } from "./together-scrubber"
import { useTogether } from "./together-provider"

/** Avatars affichés de ceux qui écoutent ; au-delà, « +3 ». */
const MAX_AVATARS = 4

/**
 * L'écoute ensemble dans la conversation : la scène quand on l'écoute, une
 * pastille « Rejoindre » quand on l'a quittée, et un mot bref (lancement
 * refusé, écoute arrêtée). À placer dans la zone des messages (relative).
 */
export function TogetherStage() {
  const together = useTogether()
  if (!together) return null
  const { listening, isJoined, message, notice, session } = together
  // Le vocal doit être dans la conversation (sinon, rien à jouer : on n'insiste pas).
  const voice = message?.attachments.find((attachment) => attachment.voice)
  const canListen = listening !== null && message !== null && voice !== undefined

  return (
    <ReducedMotionConfig>
      <AnimatePresence>
        {canListen && isJoined && (
          <ListeningScene key={listening.id} listening={listening} message={message} url={getAttachmentUrl(voice)} />
        )}
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {canListen && !isJoined && (
            <TopPill key="rejoin">
              <button
                type="button"
                onClick={session.join}
                className="press pointer-events-auto flex h-10 items-center gap-2.5 rounded-full border border-voice/30 bg-background/90 pr-1.5 pl-4 text-sm font-medium shadow-lg backdrop-blur-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 simple:h-12 simple:text-base"
              >
                <LiveDot />
                Écoute ensemble en cours
                <span className="rounded-full bg-voice px-3 py-1 text-voice-foreground">Rejoindre</span>
              </button>
            </TopPill>
          )}
          {notice && (
            <TopPill key={`notice:${notice}`}>
              <p
                role="status"
                className="rounded-full bg-foreground px-4 py-2 text-center text-sm font-medium text-background shadow-lg simple:text-base"
              >
                {notice}
              </p>
            </TopPill>
          )}
        </AnimatePresence>
      </div>
    </ReducedMotionConfig>
  )
}

function TopPill({ children }: { children: React.ReactNode }) {
  const pop = useTempoTransition(spring.pop)
  const swap = useTempoTransition(transition.swap)
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -8, scale: scale.action, filter: blur.icon }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)", transition: pop }}
      exit={{ opacity: 0, y: -8, filter: blur.icon, transition: swap }}
    >
      {children}
    </motion.div>
  )
}

interface ListeningSceneProps {
  listening: TogetherListening
  message: ChatMessage
  url: string
}

/**
 * La scène de l'écoute, posée sur la conversation : un grand orbe (le
 * décompte, puis la voix qui l'anime), l'onde qui avance pour tous au même
 * rythme, qui écoute avec vous, et les réactions qui s'envolent.
 */
function ListeningScene({ listening, message, url }: ListeningSceneProps) {
  const together = useTogether()!
  const { session, offsetMs, reactions, audience, currentUserId, canControl } = together
  const isSimple = useSimpleMode()
  const fade = useTempoTransition(transition.fade)
  const { status, countdown, positionMs, progressRef, getLevel, getHeardMs, unlock, audioProps } = useSyncedAudio({
    url,
    // Heure du serveur → heure de l'appareil.
    startsAt: listening.startsAt - offsetMs,
    durationMs: listening.durationMs,
    pausedElapsedMs: listening.pausedElapsedMs,
    isActive: true,
  })
  const levels = message.attachments.find((attachment) => attachment.voice)?.voice?.waveform ?? []
  const isMine = listening.by.id === currentUserId
  // Seul celui qui pilote l'écoute la met en pause ; les autres suivent.
  const canTogglePause = canControl && (status === "playing" || status === "paused" || status === "countdown")

  // Arrivé au bout : entendu ensemble presque en entier, le vocal compte comme écouté.
  const acknowledgedRef = useRef(false)
  const acknowledge = useEffectEvent(() => {
    if (acknowledgedRef.current || getHeardMs() < listening.durationMs * HEARD_RATIO) return
    acknowledgedRef.current = true
    together.acknowledgeHeard(message)
  })
  useEffect(() => {
    if (status === "finished") acknowledge()
  }, [status])

  // Échap quitte (chez soi) ; Espace met en pause / reprend pour tous.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        session.leave()
        return
      }
      if (event.code !== "Space" || event.repeat) return
      const target = event.target
      if (target instanceof HTMLElement) {
        const tag = target.tagName
        if (tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable) return
      }
      if (!canTogglePause) return
      event.preventDefault()
      session.togglePause()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [session, canTogglePause])

  return (
    <motion.section
      aria-label="Écoute ensemble"
      aria-modal="true"
      initial={{ opacity: 0, filter: blur.disclosure }}
      animate={{ opacity: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, filter: blur.disclosure }}
      transition={fade}
      // Fond opaque plein cadre : les messages disparaissent ; l'orbe du
      // compositeur et « Écouter le vocal » restent au-dessus (z-30).
      className="absolute inset-0 z-20 flex flex-col overflow-hidden bg-background"
    >
      <audio {...audioProps} />
      {/* Une lueur de la couleur de la voix, au centre : on est « dans » le vocal. */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/3 left-1/2 size-[36rem] -translate-1/2 rounded-full bg-voice/12 blur-3xl"
      />

      <header className="relative flex items-center gap-2 px-4 pt-4 sm:gap-3 md:px-(--reading-gutter)">
        <span className="flex min-w-0 items-center gap-2 rounded-full bg-voice/12 px-3 py-1.5 text-sm font-semibold text-voice">
          <TogetherIcon size={16} />
          <span className="truncate">Écoute ensemble</span>
        </span>
        <Listeners users={audience} />
        {/* Contrôles de session en haut : hors de l'orbe du compositeur, toujours accessibles. */}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {canControl && <StopForAllButton onStop={session.stop} />}
          <Button
            variant="ghost"
            onClick={session.leave}
            aria-label="Quitter l'écoute (elle continue pour les autres)"
            title="Quitter l'écoute (elle continue pour les autres)"
            className="h-10 gap-1.5 rounded-full px-3 text-muted-foreground simple:h-12 simple:text-base"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} aria-hidden />
            <span aria-hidden className="max-sm:hidden simple:inline">
              Quitter
            </span>
          </Button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <SceneOrb
          status={status}
          countdown={countdown}
          positionMs={positionMs}
          getLevel={getLevel}
          onUnlock={unlock}
          onTogglePause={canTogglePause ? session.togglePause : undefined}
          size={isSimple ? 168 : 136}
        />

        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-balance simple:text-2xl">
            {message.author.id === currentUserId ? "Votre vocal" : `Le vocal de ${message.author.name}`}
          </h2>
          <p role="status" className="text-sm text-pretty text-muted-foreground simple:text-base">
            {caption({ status, by: listening.by, isMine, canControl, audience })}
          </p>
        </div>

        {/* L'onde du vocal : la partie vive avance au même rythme chez tous ; qui pilote peut la parcourir. */}
        <TogetherScrubber
          levels={levels}
          progressRef={progressRef}
          positionMs={positionMs}
          durationMs={listening.durationMs}
          clockKey={`${listening.startsAt}:${listening.pausedElapsedMs}`}
          onSeek={canControl && status !== "finished" ? session.seek : undefined}
        />
      </div>

      <FlyingReactions reactions={reactions} />

      {/* Bas dégage l'orbe + le raccourci « Écouter le vocal » au premier plan. */}
      <footer className="relative flex flex-col items-center px-4 pt-2 pb-5 transition-[padding] duration-300 ease-out group-has-data-orb-floating/room:pb-28 simple:group-has-data-orb-floating/room:pb-36 motion-reduce:transition-none">
        <ReactionBar onReact={session.react} />
      </footer>
    </motion.section>
  )
}

interface CaptionInput {
  status: SyncedStatus
  /** Qui a lancé l'écoute. */
  by: ChatUser
  isMine: boolean
  /** On peut mettre en pause / reprendre : l'invitation à toucher l'orbe n'est que pour soi. */
  canControl: boolean
  audience: ChatUser[]
}

/** Ce qui se passe, en une phrase. */
function caption({ status, by, isMine, canControl, audience }: CaptionInput) {
  switch (status) {
    case "countdown":
      return isMine ? "Vous lancez l'écoute… prêts ?" : `${by.name} lance l'écoute… prêts ?`
    case "loading":
      return "Chargement du vocal…"
    case "blocked":
      return "Touchez l'orbe pour écouter avec eux"
    case "paused":
      if (canControl) return "En pause · touchez l'orbe pour reprendre"
      return `En pause · ${by.name.split(" ")[0]} reprendra pour tous`
    case "finished":
      return "Écoute terminée"
    case "playing":
      return audience.length > 0
        ? `En ce moment, avec ${formatNameList(audience.map((user) => user.name.split(" ")[0]))}`
        : "En ce moment"
  }
}

interface SceneOrbProps {
  status: SyncedStatus
  countdown: number | null
  positionMs: number
  getLevel: () => number
  onUnlock: () => void
  /** Pause / reprise partagée ; absent si l'état ne le permet pas. */
  onTogglePause?: () => void
  size: number
}

/**
 * Le cœur de la scène : le décompte (3, 2, 1) qui se transforme en voix ;
 * l'orbe respire en attendant, puis suit le volume du vocal. Toucher pendant
 * la lecture met en pause pour tous ; en pause, reprend. Bloqué par le
 * navigateur, il devient le bouton qui autorise le son.
 */
function SceneOrb({ status, countdown, positionMs, getLevel, onUnlock, onTogglePause, size }: SceneOrbProps) {
  const swap = useTempoTransition(transition.swap)
  const isBlocked = status === "blocked"
  // Les glyphes « lecture / pause » ne s'affichent qu'à qui peut toucher l'orbe.
  const isControllable = onTogglePause !== undefined
  const contentKey =
    status === "countdown" ? `count:${countdown}` : status === "paused" ? `paused:${positionMs}` : status

  const halo = (
    <VoiceHalo
      size={size}
      tone="voice"
      getLevel={status === "playing" ? getLevel : undefined}
      isBreathing={status !== "playing" && status !== "finished"}
    >
      <span className="relative grid place-items-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={contentKey}
            className="grid place-items-center"
            initial={{ opacity: 0, scale: 1.4, filter: blur.icon }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
            exit={{ opacity: 0, scale: scale.icon, filter: blur.icon, transition: swap }}
          >
            {status === "countdown" && (
              <span className="text-5xl font-semibold tabular-nums simple:text-6xl">{countdown}</span>
            )}
            {status === "loading" && <Spinner size={Math.round(size / 4)} />}
            {status === "blocked" && <Play size={Math.round(size / 3.4)} fill="currentColor" className="translate-x-1" />}
            {status === "playing" && (
              <span className="flex flex-col items-center gap-1">
                <span className="text-2xl font-semibold tabular-nums simple:text-3xl">{formatDuration(positionMs)}</span>
                {isControllable && <Pause size={Math.round(size / 7)} className="opacity-70" />}
              </span>
            )}
            {status === "paused" && (
              <span className="flex flex-col items-center gap-1">
                {isControllable ? (
                  <Play size={Math.round(size / 3.4)} fill="currentColor" className="translate-x-1" />
                ) : (
                  <Pause size={Math.round(size / 3.4)} className="opacity-80" />
                )}
                <span className="text-sm font-semibold tabular-nums opacity-80">{formatDuration(positionMs)}</span>
              </span>
            )}
            {status === "finished" && (
              <HugeiconsIcon icon={Tick02Icon} size={Math.round(size / 3.4)} strokeWidth={2.4} />
            )}
          </motion.span>
        </AnimatePresence>
      </span>
    </VoiceHalo>
  )

  if (isBlocked) {
    return (
      <button
        type="button"
        onClick={onUnlock}
        aria-label="Écouter avec eux"
        className="press rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
      >
        {halo}
      </button>
    )
  }

  if (onTogglePause) {
    const label =
      status === "paused"
        ? "Reprendre l'écoute pour tous"
        : status === "countdown"
          ? "Mettre en pause le démarrage pour tous"
          : "Mettre en pause pour tous"
    return (
      <button
        type="button"
        onClick={onTogglePause}
        aria-label={label}
        title={label}
        className="press rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
      >
        {halo}
      </button>
    )
  }

  return <div aria-hidden>{halo}</div>
}

/** Qui écoute avec vous : leurs avatars, chevauchés. */
function Listeners({ users }: { users: ChatUser[] }) {
  if (users.length === 0) return null
  const visible = users.slice(0, MAX_AVATARS)
  const hidden = users.length - visible.length

  return (
    <div
      className="flex items-center -space-x-2"
      aria-label={`Avec ${formatNameList(users.map((user) => user.name))}`}
      role="img"
    >
      {visible.map((user) => (
        <UserAvatar key={user.id} user={user} size="sm" className="ring-2 ring-background" />
      ))}
      {hidden > 0 && (
        <span className="z-10 grid size-6 place-items-center rounded-full bg-muted text-[10px] font-semibold ring-2 ring-background">
          +{hidden}
        </span>
      )}
    </div>
  )
}

/**
 * Arrête l'écoute pour tout le monde (auteur ou modérateur ; le serveur revérifie).
 * En-tête : hors de l'orbe, à côté de « Quitter ». Mobile : libellé court.
 */
function StopForAllButton({ onStop }: { onStop: () => void }) {
  return (
    <Button
      variant="ghost"
      onClick={onStop}
      aria-label="Arrêter l'écoute pour tous"
      title="Arrêter l'écoute pour tous"
      className="h-10 gap-1.5 rounded-full px-3 text-destructive hover:bg-destructive/10 hover:text-destructive simple:h-12 simple:text-base"
    >
      <HugeiconsIcon icon={StopCircleIcon} size={18} strokeWidth={2} aria-hidden />
      <span aria-hidden>
        <span className="sm:hidden">Arrêter</span>
        <span className="hidden sm:inline">Arrêter pour tous</span>
      </span>
    </Button>
  )
}

/** Les réactions, à portée de pouce : raccourcis + « + » pour un emoji libre. */
function ReactionBar({ onReact }: { onReact: (emoji: ReactionEmoji) => void }) {
  function react(emoji: ReactionEmoji) {
    navigator.vibrate?.(8)
    onReact(emoji)
  }

  return (
    <div
      role="group"
      aria-label="Réagir en direct"
      className="flex items-center gap-1 rounded-full border bg-background/90 p-1.5 shadow-lg backdrop-blur-lg"
    >
      {REACTION_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => react(emoji)}
          aria-label={`Réagir ${emoji}`}
          className="press grid size-11 place-items-center rounded-full text-2xl outline-none transition-colors [--press-scale:0.85] hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 simple:size-14 simple:text-3xl"
        >
          {emoji}
        </button>
      ))}
      <ReactionMorePicker size="lg" onSelect={react} />
    </div>
  )
}
