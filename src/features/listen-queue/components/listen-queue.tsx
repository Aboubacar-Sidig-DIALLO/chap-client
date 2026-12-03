"use client"

import Link from "next/link"
import { NextIcon, VolumeHighIcon, VolumeOffIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { AnimateIcon } from "@animate-ui/react/icons"
import { blur, ReducedMotionConfig, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Cancel01 } from "@/components/animate-ui/icons/hugeicons/cancel-01"
import { Pause } from "@/components/animate-ui/icons/hugeicons/pause"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { ImportantMark } from "@/features/chat/components/important-flag"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { VoiceScrubber } from "@/features/chat/components/voice-scrubber"
import { formatDuration } from "@/features/chat/lib/format"
import { apiUrl } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useListenQueue } from "../hooks/use-listen-queue"
import { announce, conversationHref, listenAllLabel, sourcesLabel } from "../lib/labels"
import type { UnheardVoice } from "../types"

type ListenQueueState = ReturnType<typeof useListenQueue>

/**
 * Sur l'accueil : « ▶ Écouter les 7 vocaux en attente », de tous les amis et
 * groupes, à la suite. Pendant l'écoute, la carte devient un lecteur : chaque
 * vocal s'annonce d'un carillon et de son nom dit à voix haute (« Léa, dans
 * Rando »), affiche sa place dans la file, et ses commandes : pause, suivant,
 * annonces parlées, arrêter. Rien en attente : rien ne s'affiche.
 *
 * `activeKey` : conversation ouverte à côté ; l'ouvrir arrête la file.
 */
export function ListenQueue({ activeKey }: { activeKey: string | null }) {
  const queue = useListenQueue(activeKey)
  const unfold = useTempoTransition(transition.disclosure)
  const isVisible = queue.current !== null || queue.pending.length > 0

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {isVisible && (
          <motion.div
            key="listen-queue"
            initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
            animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
            exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
            transition={unfold}
            className="overflow-hidden"
          >
            <AutoHeight>
              <Swap swapKey={queue.current ? "playing" : "idle"}>
                {queue.current ? (
                  <QueuePlayer queue={queue} current={queue.current} />
                ) : (
                  <ListenAllCard voices={queue.pending} onStart={queue.start} />
                )}
              </Swap>
            </AutoHeight>
          </motion.div>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}

/** L'invitation : combien de vocaux attendent, de qui, et pour combien de temps. */
function ListenAllCard({ voices, onStart }: { voices: UnheardVoice[]; onStart: () => void }) {
  const totalMs = voices.reduce((sum, voice) => sum + voice.voice.voice.durationMs, 0)
  const importantCount = voices.filter((voice) => voice.important).length

  return (
    <AnimateIcon animateOnHover animateOnTap asChild>
      <button
        type="button"
        onClick={onStart}
        className="press flex w-full items-center gap-3 rounded-2xl border border-read/20 bg-read/6 p-3 text-left outline-none transition-colors hover:bg-read/10 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-read text-white shadow-sm shadow-read/40 simple:size-14">
          <Play size={18} fill="currentColor" className="translate-x-px" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium tabular-nums simple:text-lg">{listenAllLabel(voices.length)}</span>
          <span className="block truncate text-sm text-muted-foreground">
            {sourcesLabel(voices)} · {formatDuration(totalMs)}
          </span>
        </span>
        {importantCount > 0 && (
          <span
            title={`Dont ${importantCount} important${importantCount > 1 ? "s" : ""}, écouté${importantCount > 1 ? "s" : ""} en premier`}
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-priority py-0.5 pr-1.5 pl-1 text-[11px] leading-none font-semibold text-priority-foreground tabular-nums"
          >
            <ImportantMark size={10} />
            {importantCount}
            <span className="sr-only"> important{importantCount > 1 ? "s" : ""}, en premier</span>
          </span>
        )}
      </button>
    </AnimateIcon>
  )
}

/** Le lecteur de la file : qui parle et où, l'onde du vocal, et les commandes. */
function QueuePlayer({ queue, current }: { queue: ListenQueueState; current: UnheardVoice }) {
  const { player, progress } = queue
  const swap = useTempoTransition(transition.swap)
  const title = announce(current)
  const hasNext = queue.pending.length > 0

  return (
    <section
      aria-label="Écoute des vocaux en attente"
      className="flex flex-col gap-2.5 rounded-2xl border border-read/20 bg-card p-3 shadow-sm"
    >
      <audio src={apiUrl(current.voice.url)} {...player.audioProps} />
      {/* Chaque vocal s'annonce aussi aux lecteurs d'écran. */}
      <p aria-live="polite" className="sr-only">
        {title}
      </p>

      <div className="flex items-center gap-3">
        {/* Pendant l'annonce, l'avatar de celui qui va parler s'anime d'un halo. */}
        <span className="relative shrink-0">
          <UserAvatar user={current.author} />
          {queue.isAnnouncing && (
            <span aria-hidden className="absolute -inset-1 rounded-full ring-2 ring-read motion-safe:animate-pulse" />
          )}
        </span>
        <div className="relative min-w-0 flex-1">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={current.messageId}
              initial={{ opacity: 0, y: 6, filter: blur.icon }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: swap }}
              exit={{ opacity: 0, y: -6, filter: blur.icon, transition: swap }}
              className="min-w-0"
            >
              {/* Ouvrir la conversation arrête la file : on y retrouve le vocal, là où on en était. */}
              <Link
                href={conversationHref(current)}
                title="Ouvrir la conversation"
                className="block truncate font-medium outline-none hover:underline focus-visible:underline simple:text-lg"
              >
                {title}
              </Link>
              <p className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                {current.important && <ImportantMark size={10} className="text-priority" />}
                {progress && `Vocal ${progress.position} sur ${progress.total}`}
                {queue.isAnnouncing && <span className="text-read"> · à suivre…</span>}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
        {queue.announceNames !== null && (
          <Button
            variant="ghost"
            size="icon"
            aria-pressed={queue.announceNames}
            aria-label="Annoncer les noms avant chaque vocal"
            title={queue.announceNames ? "Noms annoncés à voix haute" : "Noms non annoncés"}
            onClick={queue.toggleAnnounceNames}
            className={cn("size-9 shrink-0", queue.announceNames ? "text-read" : "text-muted-foreground")}
          >
            <HugeiconsIcon icon={queue.announceNames ? VolumeHighIcon : VolumeOffIcon} size={18} strokeWidth={2} />
          </Button>
        )}
        <AnimateIcon animateOnHover animateOnTap asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Arrêter l'écoute"
            title="Arrêter l'écoute"
            onClick={queue.stop}
            className="size-9 shrink-0 text-muted-foreground"
          >
            <Cancel01 size={18} />
          </Button>
        </AnimateIcon>
      </div>

      <VoiceScrubber
        levels={current.voice.voice.waveform}
        progressRef={player.progressRef}
        currentMs={player.currentMs}
        durationMs={player.durationMs}
        onSeek={player.seek}
        label={`Position dans le vocal de ${current.author.name}`}
      />

      <div className="flex items-center justify-center gap-3">
        <AnimateIcon animateOnHover animateOnTap asChild>
          <button
            type="button"
            onClick={queue.togglePlay}
            aria-label={
              queue.isAnnouncing ? "Écouter le vocal tout de suite" : player.isPlaying ? "Mettre en pause" : "Reprendre l'écoute"
            }
            className="press grid size-12 place-items-center rounded-full bg-read text-white shadow-sm shadow-read/40 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 simple:size-14"
          >
            {player.isPlaying ? (
              <Pause size={20} fill="currentColor" />
            ) : (
              <Play size={20} fill="currentColor" className="translate-x-px" />
            )}
          </button>
        </AnimateIcon>
        <Button
          variant="ghost"
          onClick={queue.skip}
          disabled={!hasNext}
          aria-label="Passer au vocal suivant"
          className="h-10 gap-1.5 rounded-full px-3 text-muted-foreground"
        >
          <HugeiconsIcon icon={NextIcon} size={18} strokeWidth={2} aria-hidden />
          Suivant
        </Button>
      </div>
    </section>
  )
}
