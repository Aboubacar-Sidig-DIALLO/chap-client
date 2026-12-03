"use client"

import { useEffect, useEffectEvent, useState } from "react"
import { AnimateIcon } from "@animate-ui/react/icons"
import { Pause } from "@/components/animate-ui/icons/hugeicons/pause"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { AnimatedItem, AnimatedItems } from "@/components/motion/animated-list"
import { Button } from "@/components/ui/button"
import { Emoji } from "@/features/chat/components/emoji"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { useVoicePlayback } from "@/features/chat/components/voice-playback"
import { VoiceScrubber } from "@/features/chat/components/voice-scrubber"
import { Waveform } from "@/features/chat/components/waveform"
import { useAudioPlayer } from "@/features/chat/hooks/use-audio-player"
import { getJumboEmojis } from "@/features/chat/lib/emoji"
import { formatDuration } from "@/features/chat/lib/format"
import type { RoundTableAnswer } from "@/features/chat/types"
import { apiUrl } from "@/lib/api"
import { cn } from "@/lib/utils"
import { formatAnswerCount } from "../lib/round-table"

interface RoundTableAnswersProps {
  answers: RoundTableAnswer[]
  currentUserId: string
}

/**
 * Les réponses, découvertes, dans l'ordre où elles sont arrivées : les écrites
 * se lisent sur place ; les vocales s'écoutent d'un geste, ou toutes à la
 * suite (« Tout écouter »). Une seule voix à la fois avec le reste de la
 * conversation, à la même vitesse qu'elle.
 */
export function RoundTableAnswers({ answers, currentUserId }: RoundTableAnswersProps) {
  const playback = useVoicePlayback()
  /** La réponse vocale en cours d'écoute (son rang), et si l'on enchaîne les suivantes. */
  const [active, setActive] = useState<{ index: number; isChained: boolean } | null>(null)
  const current = active ? answers[active.index] : null
  const voiceCount = answers.filter((answer) => answer.voice).length

  /** La prochaine réponse vocale après `index` ; `null` s'il n'y en a plus. */
  function nextVoiceAfter(index: number) {
    const next = answers.findIndex((answer, position) => position > index && answer.voice)
    return next === -1 ? null : next
  }

  const player = useAudioPlayer({
    source: current?.voice ? apiUrl(current.voice.url) : null,
    knownDurationMs: current?.durationMs,
    rate: playback.rate,
    autoPlay: true,
    // Une seule voix : le vocal de la conversation en cours se met en pause.
    onPlay: () => {
      if (playback.nowPlaying?.isPlaying) playback.toggleNowPlaying()
    },
    onEnded: () => {
      const next = active?.isChained ? nextVoiceAfter(active.index) : null
      setActive(next === null ? null : { index: next, isChained: true })
    },
    onError: () => setActive(null),
  })

  // Et l'inverse : un vocal de la conversation lancé met la réponse en pause.
  const isConversationPlaying = playback.nowPlaying?.isPlaying ?? false
  const pauseAnswer = useEffectEvent(() => player.pause())
  useEffect(() => {
    if (isConversationPlaying) pauseAnswer()
  }, [isConversationPlaying])

  function toggle(index: number) {
    if (active?.index === index) player.toggle()
    else setActive({ index, isChained: false })
  }

  function playAll() {
    const first = nextVoiceAfter(-1)
    if (first !== null) setActive({ index: first, isChained: true })
  }

  const isPlayingAll = active?.isChained === true && player.isPlaying

  return (
    <div className="flex flex-col gap-2">
      {current?.voice && <audio src={apiUrl(current.voice.url)} {...player.audioProps} />}
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-xs font-medium text-muted-foreground">{formatAnswerCount(answers.length)}</p>
        {voiceCount > 1 && (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => (isPlayingAll ? player.pause() : playAll())}
            className="-mr-1.5 gap-1 text-voice hover:text-voice"
          >
            {isPlayingAll ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
            {isPlayingAll ? "Pause" : "Tout écouter"}
          </Button>
        )}
      </div>

      <ul className="flex flex-col gap-1">
        <AnimatedItems>
          {answers.map((answer, index) => {
            const name = answer.user.id === currentUserId ? "Vous" : answer.user.name
            return answer.kind === "text" ? (
              <AnimatedItem key={answer.user.id} className="flex items-start gap-2.5 rounded-2xl p-1.5">
                <UserAvatar user={answer.user} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{name}</p>
                  <TextAnswer text={answer.text ?? ""} />
                </div>
              </AnimatedItem>
            ) : (
              <VoiceAnswerRow
                key={answer.user.id}
                answer={answer}
                name={name}
                isActive={active?.index === index}
                player={player}
                onToggle={() => toggle(index)}
              />
            )
          })}
        </AnimatedItems>
      </ul>
    </div>
  )
}

/**
 * Une réponse écrite, dans une petite bulle. Rien que des emojis (« 🥳🔥 ») :
 * ils s'affichent en grand et s'animent, sans bulle, comme dans la conversation.
 */
function TextAnswer({ text }: { text: string }) {
  const jumbo = getJumboEmojis(text)
  if (jumbo) {
    return (
      <p aria-label={text} className="mt-0.5 flex gap-1">
        {jumbo.map((emoji, index) => (
          <Emoji key={index} emoji={emoji} size={36} animated />
        ))}
      </p>
    )
  }
  return (
    <p className="mt-0.5 w-fit max-w-full rounded-2xl rounded-tl-md bg-muted px-3 py-1.5 text-sm whitespace-pre-wrap wrap-break-word">
      {text}
    </p>
  )
}

interface VoiceAnswerRowProps {
  answer: RoundTableAnswer
  name: string
  isActive: boolean
  player: ReturnType<typeof useAudioPlayer>
  onToggle: () => void
}

/** Une réponse vocale : l'avatar sert de bouton lecture ; l'onde en cours se parcourt, les autres se devinent. */
function VoiceAnswerRow({ answer, name, isActive, player, onToggle }: VoiceAnswerRowProps) {
  const isPlaying = isActive && player.isPlaying
  const waveform = answer.waveform ?? []

  return (
    <AnimatedItem
      data-active={isActive || undefined}
      className="flex items-center gap-2.5 rounded-2xl p-1.5 transition-colors data-active:bg-voice/8"
    >
      <AnimateIcon animateOnHover animateOnTap asChild>
        <button
          type="button"
          onClick={onToggle}
          disabled={!answer.voice}
          aria-label={isPlaying ? `Mettre en pause la réponse de ${name}` : `Écouter la réponse de ${name}`}
          className="press relative shrink-0 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
        >
          <UserAvatar user={answer.user} />
          <span
            aria-hidden
            className={cn(
              "absolute -right-1 -bottom-1 grid size-4.5 place-items-center rounded-full bg-voice text-voice-foreground ring-2 ring-card",
              isPlaying && "motion-safe:animate-pulse"
            )}
          >
            {isPlaying ? <Pause size={9} fill="currentColor" /> : <Play size={9} fill="currentColor" />}
          </span>
        </button>
      </AnimateIcon>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        {isActive ? (
          <VoiceScrubber
            levels={waveform}
            progressRef={player.progressRef}
            currentMs={player.currentMs}
            durationMs={player.durationMs}
            onSeek={player.seek}
            waveformClassName="h-5"
            label={`Position dans la réponse de ${name}`}
          />
        ) : (
          <Waveform levels={waveform} className="h-5 text-muted-foreground/50" />
        )}
      </div>
      {!isActive && (
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatDuration(answer.durationMs ?? 0)}
        </span>
      )}
    </AnimatedItem>
  )
}
