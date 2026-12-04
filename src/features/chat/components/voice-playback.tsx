"use client"

import { createContext, use, useEffect, useEffectEvent, useRef, useState } from "react"
import { createAudioMeter, elementSource, type AudioMeter } from "@/components/voice-audio"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { profilePhotoSrc } from "@/lib/api"
import { closeAudioContext } from "@/lib/audio-context"
import { useMediaSession, voiceTrackTitle } from "@/lib/media-session"
import { isPlayableAudio } from "../lib/attachments"
import { getResumePositionMs } from "../lib/listen-resume"
import {
  nextPlaybackRate,
  readPlaybackRate,
  storePlaybackRate,
  type PlaybackRate,
} from "../lib/playback-rate"
import type { ChatMessage, ChatUser, LiveListener } from "../types"

/** Ce qu'un lecteur expose au coordinateur. */
export interface PlayerControls {
  play: () => void
  pause: () => void
  /** Se place à `ms` du début. */
  seekTo: (ms: number) => void
  /** Position actuelle (ms). */
  getPositionMs: () => number
  /** Fait défiler la conversation jusqu'au lecteur. */
  reveal: () => void
}

export interface NowPlaying {
  attachmentId: string
  author: ChatUser
  isPlaying: boolean
}

/** Un vocal de la conversation (une pièce jointe audio, et son message). */
export interface VoiceItem {
  attachmentId: string
  message: ChatMessage
}

/** Où en est la lecture enchaînée : « vocal 2 sur 5 ». */
export interface SequenceProgress {
  position: number
  total: number
}

interface VoicePlaybackContextValue {
  /** Les vocaux de la conversation, dans l'ordre d'affichage (vue unique exceptée). */
  voices: VoiceItem[]
  /** Le lecteur d'un vocal, s'il est à l'écran (écoute en plein écran). */
  getPlayer: (attachmentId: string) => PlayerControls | undefined
  /** Vitesse de lecture, retenue par l'appareil. */
  rate: PlaybackRate
  cycleRate: () => void
  nowPlaying: NowPlaying | null
  /** Vocaux reçus pas encore écoutés, dans toute la conversation. */
  unheardCount: number
  /** Parmi eux, ceux marqués importants (écoutés en premier). */
  unheardImportantCount: number
  /**
   * Écoute tous les vocaux non écoutés à la suite : les importants d'abord,
   * puis les autres, du plus ancien au plus récent.
   */
  playUnheard: () => void
  /** Lecture enchaînée en cours ; `null` sinon. */
  sequence: SequenceProgress | null
  /** Passe au vocal non écouté suivant (celui en cours reste « non écouté »). */
  skipToNext: () => void
  /** Il reste un vocal non écouté après celui en cours. */
  hasNext: boolean
  /** Vocal reçu que l'utilisateur n'a pas encore écouté. */
  isUnheard: (message: ChatMessage) => boolean
  /** Participants qui écoutent ce message à l'instant même. */
  getLiveListeners: (messageId: string) => ChatUser[]
  /** Inscrit un lecteur ; renvoie la fonction de désinscription. */
  register: (attachmentId: string, controls: PlayerControls) => () => void
  handlePlay: (attachmentId: string, element: HTMLAudioElement) => void
  handlePause: (attachmentId: string) => void
  handleEnded: (attachmentId: string) => void
  /** Position atteinte pendant la lecture (de 0 à 1). */
  handleProgress: (attachmentId: string, ratio: number) => void
  /**
   * Écoute le vocal d'un message à partir de `atMs` (moment cité par une
   * réponse ou une réaction). `false` si son lecteur n'est pas à l'écran.
   */
  playFrom: (messageId: string, atMs: number) => boolean
  /**
   * Où en est l'écoute du vocal d'un message (ms), s'il a été entamé (en
   * cours ou en pause) ; `null` s'il est au début. Lu à la demande.
   */
  getPosition: (messageId: string) => number | null
  /**
   * Où reprendre un vocal reçu entamé lors d'une visite précédente (ms) ;
   * `0` : depuis le début. Voir `getResumePositionMs`.
   */
  getResumePositionMs: (message: ChatMessage, durationMs: number) => number
  /** Met en pause ou relance le vocal en cours (mini-lecteur). */
  toggleNowPlaying: () => void
  /** Arrête le vocal en cours et ferme le mini-lecteur. */
  stop: () => void
  /** Volume du vocal en cours (0 à 1), lu à chaque image par l'orbe vocal. */
  getLevel: () => number
  /** Volume par bande de fréquence du vocal en cours, pour l'orbe vocal. */
  getSpectrum: () => ArrayLike<number>
}

const SILENCE = new Float32Array(8)

const VoicePlaybackContext = createContext<VoicePlaybackContextValue | null>(null)

export function useVoicePlayback() {
  const context = use(VoicePlaybackContext)
  if (!context) throw new Error("useVoicePlayback doit être utilisé dans <VoicePlaybackProvider>")
  return context
}

interface VoicePlaybackProviderProps {
  messages: ChatMessage[]
  currentUserId: string
  /** Le nom du groupe (« Rando ») ; `null` entre amis. Affiché sur l'écran verrouillé. */
  groupName: string | null
  /** Participants qui écoutent un vocal en ce moment. */
  liveListeners: LiveListener[]
  /** Appelé quand l'utilisateur commence (`messageId`) ou cesse (`null`) d'écouter un vocal reçu. */
  onListeningChange: (messageId: string | null) => void
  /** Appelé quand l'écoute d'un vocal reçu, pas encore entendu en entier, avance (`percent` de 0 à 100). */
  onListenProgress: (messageId: string, percent: number) => void
  /** Appelé quand un vocal reçu a été écouté jusqu'au bout pour la première fois. */
  onListened: (message: ChatMessage) => void
  children: React.ReactNode
}

/**
 * Coordonne l'écoute dans la conversation : un seul vocal à la fois, une
 * vitesse commune (retenue par l'appareil), les accusés « en écoute » puis
 * « écouté », et l'enchaînement :
 * - un vocal fini passe au suivant s'il n'a pas été écouté (une suite de vocaux) ;
 * - « Écouter les vocaux » (`playUnheard`) joue tous les non écoutés à la
 *   suite, même séparés par d'autres messages, avec sa progression (`sequence`) :
 *   les vocaux marqués importants d'abord, puis les autres.
 */
export function VoicePlaybackProvider({
  messages,
  currentUserId,
  groupName,
  liveListeners,
  onListeningChange,
  onListenProgress,
  onListened,
  children,
}: VoicePlaybackProviderProps) {
  const playersRef = useRef(new Map<string, PlayerControls>())
  const audioContextRef = useRef<AudioContext | null>(null)
  const meterRef = useRef<AudioMeter | null>(null)
  const [storedRate, setRate] = useState<PlaybackRate>(readPlaybackRate)
  // Mode simplifié : la vitesse ne se règle plus (bouton masqué), les vocaux passent à vitesse normale.
  const isSimple = useSimpleMode()
  const rate: PlaybackRate = isSimple ? 1 : storedRate
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null)
  /** Lecture enchaînée (« Écouter les vocaux ») : nombre de vocaux déjà passés. */
  const [sequence, setSequence] = useState<{ done: number } | null>(null)
  // Fonctions stables : lues à chaque image, elles ne relancent aucune boucle d'animation.
  const [readers] = useState(() => ({
    getLevel: () => meterRef.current?.getLevel() ?? 0,
    getSpectrum: (): ArrayLike<number> => meterRef.current?.getSpectrum() ?? SILENCE,
  }))

  // Un seul contexte audio pour toute la conversation, créé et réveillé dans un
  // geste de l'utilisateur (le navigateur l'exige) : la lecture qui suit le
  // traverse sans jamais tomber sur un contexte endormi, donc muet.
  useEffect(() => {
    function wake() {
      audioContextRef.current ??= new AudioContext()
      if (audioContextRef.current.state === "suspended") void audioContextRef.current.resume()
    }
    window.addEventListener("pointerdown", wake, true)
    window.addEventListener("keydown", wake, true)
    return () => {
      window.removeEventListener("pointerdown", wake, true)
      window.removeEventListener("keydown", wake, true)
      meterRef.current?.disconnect()
      meterRef.current = null
      // Oublié une fois fermé : un remontage (mode strict) en recrée un neuf.
      if (audioContextRef.current) closeAudioContext(audioContextRef.current)
      audioContextRef.current = null
    }
  }, [])

  /** Branche la mesure du son sur le vocal en cours (sans effet si impossible). */
  function meter(element: HTMLAudioElement) {
    const context = audioContextRef.current
    if (!context) return

    meterRef.current?.disconnect()
    try {
      meterRef.current = createAudioMeter(context, elementSource(element, context).node)
    } catch {
      // Mesure indisponible : la lecture continue, l'orbe reste au repos.
      meterRef.current = null
    }
  }

  // Les vocaux de la conversation, dans l'ordre d'affichage. Ceux à écoute
  // unique n'en font pas partie : ils s'ouvrent à part, une fois.
  const queue: VoiceItem[] = messages.flatMap((message) =>
    (message.viewOnce ? [] : message.attachments)
      .filter((attachment) => isPlayableAudio(attachment.mimeType))
      .map((attachment) => ({ attachmentId: attachment.id, message }))
  )

  // L'ordre de l'écoute enchaînée (« Écouter les vocaux ») : les vocaux
  // marqués importants d'abord, puis les autres, chacun dans l'ordre d'arrivée.
  const sequenceQueue = [
    ...queue.filter((item) => item.message.important),
    ...queue.filter((item) => !item.message.important),
  ]

  function findItem(attachmentId: string) {
    return queue.find((item) => item.attachmentId === attachmentId)
  }

  function isUnheard(message: ChatMessage) {
    return (
      message.author.id !== currentUserId &&
      !message.listenedBy.some((user) => user.id === currentUserId)
    )
  }

  function getLiveListeners(messageId: string) {
    return liveListeners
      .filter((listener) => listener.messageId === messageId)
      .map((listener) => listener.user)
  }

  // Les autres voient « en écoute » tant qu'un de leurs vocaux joue ici (pas en pause).
  const playingMessage = nowPlaying?.isPlaying
    ? findItem(nowPlaying.attachmentId)?.message
    : undefined
  const listeningId =
    playingMessage && playingMessage.author.id !== currentUserId ? playingMessage.id : null

  const announceListening = useEffectEvent(onListeningChange)
  useEffect(() => {
    announceListening(listeningId)
  }, [listeningId])

  function register(attachmentId: string, controls: PlayerControls) {
    playersRef.current.set(attachmentId, controls)
    return () => {
      playersRef.current.delete(attachmentId)
    }
  }

  function handlePlay(attachmentId: string, element: HTMLAudioElement) {
    // Un seul vocal à la fois.
    if (nowPlaying && nowPlaying.attachmentId !== attachmentId) {
      playersRef.current.get(nowPlaying.attachmentId)?.pause()
    }
    meter(element)

    const item = findItem(attachmentId)
    if (!item) return
    setNowPlaying({ attachmentId, author: item.message.author, isPlaying: true })
  }

  function handlePause(attachmentId: string) {
    setNowPlaying((current) =>
      current?.attachmentId === attachmentId ? { ...current, isPlaying: false } : current
    )
  }

  const unheardItems = sequenceQueue.filter((item) => isUnheard(item.message))
  // En lecture enchaînée, on suit son ordre (importants en tête) ; sinon, l'affichage.
  const order = sequence ? sequenceQueue : queue
  const orderIndex = nowPlaying
    ? order.findIndex((item) => item.attachmentId === nowPlaying.attachmentId)
    : -1
  /** Les non écoutés qui suivent celui en cours, dans l'ordre d'écoute. */
  const upcoming =
    orderIndex === -1 ? [] : order.slice(orderIndex + 1).filter((item) => isUnheard(item.message))

  /**
   * Le vocal qui suit celui-ci : en lecture enchaînée, le prochain non écouté
   * où qu'il soit (importants d'abord) ; sinon, seulement le suivant immédiat
   * s'il n'a pas été écouté (une suite de vocaux).
   */
  function nextAfter(attachmentId: string) {
    const index = order.findIndex((item) => item.attachmentId === attachmentId)
    if (index === -1) return undefined
    if (sequence) return order.slice(index + 1).find((item) => isUnheard(item.message))
    const next = order[index + 1]
    return next && isUnheard(next.message) ? next : undefined
  }

  function playItem(attachmentId: string) {
    const player = playersRef.current.get(attachmentId)
    player?.reveal()
    player?.play()
  }

  function handleEnded(attachmentId: string) {
    const current = findItem(attachmentId)

    // « Écouté » seulement une fois le vocal entendu jusqu'au bout.
    if (current && isUnheard(current.message)) {
      onListenProgress(current.message.id, 100)
      onListened(current.message)
    }

    const next = nextAfter(attachmentId)
    if (next) {
      setSequence((current) => current && { done: current.done + 1 })
      playItem(next.attachmentId)
      return
    }
    setSequence(null)
    setNowPlaying(null)
  }

  function playUnheard() {
    const first = unheardItems[0]
    if (!first) return
    if (nowPlaying && nowPlaying.attachmentId !== first.attachmentId) {
      playersRef.current.get(nowPlaying.attachmentId)?.pause()
    }
    setSequence({ done: 0 })
    playItem(first.attachmentId)
  }

  function skipToNext() {
    const next = upcoming[0]
    if (!nowPlaying || !next) return
    playersRef.current.get(nowPlaying.attachmentId)?.pause()
    setSequence((current) => ({ done: (current?.done ?? 0) + 1 }))
    playItem(next.attachmentId)
  }

  // « Vocal 2 sur 5 » : ceux déjà passés, celui en cours, et les non écoutés qui suivent.
  const sequenceProgress =
    sequence && nowPlaying
      ? { position: sequence.done + 1, total: sequence.done + 1 + upcoming.length }
      : null

  function handleProgress(attachmentId: string, ratio: number) {
    const item = findItem(attachmentId)
    if (item && isUnheard(item.message)) {
      onListenProgress(item.message.id, Math.floor(ratio * 100))
    }
  }

  function playerOf(messageId: string) {
    const item = queue.find((entry) => entry.message.id === messageId)
    return item ? playersRef.current.get(item.attachmentId) : undefined
  }

  function playFrom(messageId: string, atMs: number) {
    const player = playerOf(messageId)
    if (!player) return false

    // Un saut volontaire interrompt la lecture enchaînée.
    setSequence(null)
    player.reveal()
    player.seekTo(atMs)
    player.play()
    return true
  }

  function getPosition(messageId: string) {
    const ms = playerOf(messageId)?.getPositionMs() ?? 0
    return ms > 0 ? Math.round(ms) : null
  }

  function toggleNowPlaying() {
    if (!nowPlaying) return
    const player = playersRef.current.get(nowPlaying.attachmentId)
    if (nowPlaying.isPlaying) player?.pause()
    else player?.play()
  }

  function stop() {
    if (nowPlaying) playersRef.current.get(nowPlaying.attachmentId)?.pause()
    setSequence(null)
    setNowPlaying(null)
  }

  function cycleRate() {
    const next = nextPlaybackRate(rate)
    storePlaybackRate(next)
    setRate(next)
  }

  // Écran verrouillé, casque Bluetooth : le vocal en cours (« Vocal de Léa · Rando »),
  // la photo de son auteur, et ses commandes — lecture, pause, suivant, ±10 s.
  const playingItem = nowPlaying ? findItem(nowPlaying.attachmentId) : undefined
  const playingAttachment = playingItem?.message.attachments.find(
    (attachment) => attachment.id === playingItem.attachmentId
  )
  const playingPlayer = () => (nowPlaying ? playersRef.current.get(nowPlaying.attachmentId) : undefined)

  useMediaSession({
    track: playingItem && playingAttachment
      ? {
          // Un simple fichier audio garde son nom ; un vocal dit qui parle, et où.
          title: playingAttachment.voice
            ? voiceTrackTitle(playingItem.message.author.name, groupName)
            : playingAttachment.name,
          artist:
            sequenceProgress && sequenceProgress.total > 1
              ? `Vocal ${sequenceProgress.position} sur ${sequenceProgress.total}`
              : playingAttachment.voice
                ? undefined
                : playingItem.message.author.name,
          artworkUrl: profilePhotoSrc(playingItem.message.author.avatarUrl),
        }
      : null,
    isPlaying: nowPlaying?.isPlaying ?? false,
    controls: {
      play: () => {
        // Relancé depuis l'écran verrouillé, sans toucher la page : le son traverse
        // le contexte audio (orbe vocal), qui doit être réveillé lui aussi.
        if (audioContextRef.current?.state === "suspended") void audioContextRef.current.resume()
        playingPlayer()?.play()
      },
      pause: () => playingPlayer()?.pause(),
      seekTo: (ms) => playingPlayer()?.seekTo(ms),
      next: upcoming.length > 0 ? skipToNext : undefined,
      stop,
      getPosition: () => {
        const durationMs = playingAttachment?.voice?.durationMs ?? 0
        const player = playingPlayer()
        return player && durationMs > 0
          ? { durationMs, positionMs: player.getPositionMs(), rate }
          : null
      },
    },
  })

  return (
    <VoicePlaybackContext
      value={{
        voices: queue,
        getPlayer: (attachmentId) => playersRef.current.get(attachmentId),
        rate,
        cycleRate,
        nowPlaying,
        unheardCount: unheardItems.length,
        playUnheard,
        sequence: sequenceProgress,
        skipToNext,
        hasNext: upcoming.length > 0,
        unheardImportantCount: unheardItems.filter((item) => item.message.important).length,
        isUnheard,
        getLiveListeners,
        register,
        handlePlay,
        handlePause,
        handleEnded,
        handleProgress,
        playFrom,
        getPosition,
        getResumePositionMs: (message, durationMs) =>
          getResumePositionMs(message, currentUserId, durationMs),
        toggleNowPlaying,
        stop,
        getLevel: readers.getLevel,
        getSpectrum: readers.getSpectrum,
      }}
    >
      {children}
    </VoicePlaybackContext>
  )
}
