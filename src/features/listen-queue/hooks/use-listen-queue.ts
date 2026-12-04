"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import { CHIME_DURATION_MS, playSound } from "@/components/ui-sounds"
import { useAudioPlayer } from "@/features/chat/hooks/use-audio-player"
import { resumePositionMs } from "@/features/chat/lib/listen-resume"
import { readPlaybackRate } from "@/features/chat/lib/playback-rate"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { useSocialEvents } from "@/features/social/hooks/use-social-events"
import { apiUrl, profilePhotoSrc } from "@/lib/api"
import { useMediaSession, voiceTrackTitle } from "@/lib/media-session"
import { listenQueueApi } from "../lib/api"
import { spokenAnnouncement, spokenEnd } from "../lib/labels"
import {
  canSpeak,
  prepareVoice,
  primeSpeech,
  readAnnouncePreference,
  speak,
  storeAnnouncePreference,
  wait,
} from "@/lib/speech"
import type { UnheardVoice } from "../types"

/** Une rafale de messages ne recharge la file qu'une fois. */
const REFRESH_DELAY_MS = 600
/** Un souffle entre l'annonce et la voix : on sait que « c'est parti ». */
const BREATH_MS = 300
/** Volume du carillon de passage : bien audible, sans faire sursauter. */
const CHIME_VOLUME = 0.9

/**
 * L'écoute en cours : le vocal, ceux déjà passés (écoutés ou sautés), et le
 * moment — son annonce (carillon, puis son nom dit à voix haute), puis sa lecture.
 */
interface Session {
  current: UnheardVoice
  /** Le vocal d'avant, pour annoncer celui-ci avec naturel (« Tom, toujours dans le groupe Rando »). */
  previous: UnheardVoice | null
  passedIds: readonly string[]
  phase: "announcing" | "playing"
}

/**
 * File d'écoute de l'accueil : les vocaux en attente de toutes les
 * conversations, tenus à jour en temps réel, à enchaîner d'un geste.
 *
 * Chaque passage s'entend, même téléphone en poche : un carillon, le nom dit
 * à voix haute (« Léa, dans le groupe Rando »), un souffle, puis le vocal. Les annonces
 * parlées se coupent d'un bouton ; le carillon reste.
 *
 * Chaque vocal entendu jusqu'au bout est « écouté » (et vu) pour de bon, comme
 * dans sa conversation ; un vocal sauté ou interrompu garde sa progression,
 * et reprendra là. Ouvrir une conversation met fin à la file : une seule voix
 * à la fois.
 *
 * `activeKey` : conversation ouverte à côté (voir `conversationKey`), `null` sur l'accueil.
 */
export function useListenQueue(activeKey: string | null) {
  const [voices, setVoices] = useState<UnheardVoice[]>([])
  const [session, setSession] = useState<Session | null>(null)
  const [announceNames, setAnnounceNames] = useState(readAnnouncePreference)
  const isSimple = useSimpleMode()
  /** Jusqu'où le vocal en cours a été écouté (0 à 100), pour le dire au serveur en le quittant. */
  const reachedPercentRef = useRef(0)
  /** Le vocal déjà lancé : une pause ne doit pas le relancer tout seul. */
  const startedIdRef = useRef<string | null>(null)
  const latestLoadRef = useRef(0)
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  const current = session?.current ?? null
  /** Les vocaux qui suivent, à jour (un nouveau vocal rejoint la file en cours). */
  const upcoming = session
    ? voices.filter(
        (voice) => voice.messageId !== session.current.messageId && !session.passedIds.includes(voice.messageId)
      )
    : voices

  // Mode simplifié : vitesse normale, comme dans les conversations.
  const rate = isSimple ? 1 : readPlaybackRate()
  const player = useAudioPlayer({
    source: current ? apiUrl(current.voice.url) : null,
    knownDurationMs: current?.voice.voice.durationMs,
    rate,
    initialPositionMs: current ? resumePositionMs(current.listenedPercent, current.voice.voice.durationMs) : 0,
    onProgress: (ratio) => {
      reachedPercentRef.current = Math.max(reachedPercentRef.current, Math.floor(ratio * 100))
    },
    onEnded: () => finishCurrent(),
    // Disparu entre-temps (retiré, supprimé) : on passe au suivant.
    onError: () => {
      if (session) advance()
    },
  })

  async function load() {
    const load = ++latestLoadRef.current
    try {
      const next = await listenQueueApi.getUnheard()
      if (load === latestLoadRef.current) setVoices(next)
    } catch {
      // Hors ligne : la file reste telle quelle, la prochaine connexion la recharge.
    }
  }

  function scheduleRefresh() {
    clearTimeout(refreshTimerRef.current)
    refreshTimerRef.current = setTimeout(() => void load(), REFRESH_DELAY_MS)
  }
  useEffect(() => () => clearTimeout(refreshTimerRef.current), [])

  // La voix la plus naturelle se choisit d'avance : la première annonce n'attend pas.
  useEffect(() => prepareVoice(), [])

  useSocialEvents({
    onConnect: () => void load(),
    onChange: scheduleRefresh,
    onMessage: scheduleRefresh,
    onMessageRemoved: scheduleRefresh,
    // Écouté ailleurs (dans sa conversation, en podcast, sur un autre écran) : il n'est plus
    // en attente, la file l'oublie aussitôt — on ne l'entend jamais deux fois.
    onVoiceListened: ({ messageId }) => {
      setVoices((list) => list.filter((voice) => voice.messageId !== messageId))
    },
  })

  /** Dit au serveur où en est l'écoute (sans bloquer, sans erreur affichée). */
  function report(voice: UnheardVoice, percent: number) {
    listenQueueApi.reportListen(voice.conversation, voice.messageId, percent).catch(() => {})
  }

  /** Annonce `voice`, puis la lit (après `previous` et les autres `passedIds`). */
  function queueVoice(voice: UnheardVoice, passedIds: readonly string[], previous: UnheardVoice | null) {
    reachedPercentRef.current = voice.listenedPercent
    setSession({ current: voice, previous, passedIds, phase: "announcing" })
    // Entamé : son auteur ne peut plus le compléter pendant qu'on l'écoute.
    if (voice.listenedPercent === 0) report(voice, 1)
  }

  // L'annonce : carillon (déjà joué au premier, dans le geste qui lance la file),
  // le nom dit à voix haute, un souffle — puis la lecture. Interrompue si l'on
  // saute, arrête ou lance le vocal tout de suite.
  const announcingId = session?.phase === "announcing" ? session.current.messageId : null
  const announceCurrent = useEffectEvent(async (signal: AbortSignal) => {
    if (!session) return
    if (session.passedIds.length > 0) playSound("chime", CHIME_VOLUME)
    // Le nom suit le carillon, sans le couvrir.
    await wait(CHIME_DURATION_MS, signal)
    if (announceNames) {
      const position = session.passedIds.length + 1
      const text = spokenAnnouncement({
        voice: session.current,
        previous: session.previous,
        position,
        total: position + upcoming.length,
      })
      await speak(text, signal)
    }
    await wait(BREATH_MS, signal)
    if (!signal.aborted) startPlaying()
  })
  useEffect(() => {
    if (!announcingId) return
    const controller = new AbortController()
    void announceCurrent(controller.signal)
    return () => controller.abort()
  }, [announcingId])

  // La lecture démarre une fois l'annonce finie et le fichier prêt (une seule fois par vocal).
  const playingId = session?.phase === "playing" ? session.current.messageId : null
  const playNow = useEffectEvent(() => player.play())
  useEffect(() => {
    if (!playingId || !player.isReady || startedIdRef.current === playingId) return
    startedIdRef.current = playingId
    playNow()
  }, [playingId, player.isReady])

  function startPlaying() {
    setSession((value) => value && { ...value, phase: "playing" })
  }

  /** Quitte le vocal en cours sans l'avoir fini : sa progression est gardée. */
  function leaveCurrent() {
    if (!current) return
    player.pause()
    const reached = Math.min(reachedPercentRef.current, 99)
    if (reached > current.listenedPercent) report(current, reached)
  }

  /** Passe au vocal suivant (sauté, ou illisible), ou referme la file s'il n'y en a plus. */
  function advance() {
    const next = upcoming[0]
    if (session && next) {
      queueVoice(next, [...session.passedIds, session.current.messageId], session.current)
      return
    }
    setSession(null)
  }

  /** Le vocal en cours a été entendu jusqu'au bout : écouté, et vu. */
  function finishCurrent() {
    if (!current) return
    report(current, 100)
    setVoices((list) => list.filter((voice) => voice.messageId !== current.messageId))
    if (upcoming.length > 0) {
      advance()
      return
    }
    // Tout est écouté : un dernier signal, pour le savoir sans regarder.
    setSession(null)
    playSound("done", CHIME_VOLUME)
    if (announceNames) void speak(spokenEnd(), new AbortController().signal)
  }

  /** Lance la file — dans le geste de l'utilisateur : le carillon et la voix y sont autorisés. */
  function start() {
    const first = voices[0]
    if (!first) return
    primeSpeech()
    playSound("chime", CHIME_VOLUME)
    queueVoice(first, [], null)
  }

  /** Lecture / pause ; pendant l'annonce, écouter le vocal tout de suite. */
  function togglePlay() {
    if (session?.phase === "announcing") startPlaying()
    else player.toggle()
  }

  function play() {
    if (session?.phase === "announcing") startPlaying()
    else player.play()
  }

  /** Pause ; pendant l'annonce, elle se tait et le vocal attend, prêt, qu'on le relance. */
  function pause() {
    if (session?.phase === "announcing") {
      startedIdRef.current = session.current.messageId
      startPlaying()
      return
    }
    player.pause()
  }

  function skip() {
    leaveCurrent()
    advance()
  }

  function stop() {
    leaveCurrent()
    setSession(null)
  }

  function toggleAnnounceNames() {
    const next = !announceNames
    setAnnounceNames(next)
    storeAnnouncePreference(next)
    // Coupé en pleine phrase : elle s'arrête, et le vocal suit aussitôt.
    if (!next && canSpeak()) window.speechSynthesis.cancel()
  }

  // Une conversation s'ouvre : la file s'arrête (une seule voix à la fois).
  const stopForConversation = useEffectEvent(stop)
  useEffect(() => {
    if (activeKey) stopForConversation()
  }, [activeKey])

  const position = session ? session.passedIds.length + 1 : 0
  const total = position + upcoming.length

  // Écran verrouillé, casque Bluetooth : « Vocal de Léa · Rando », « Vocal 2 sur 7 »,
  // la photo de Léa, et les commandes (lecture, pause, suivant, ±10 s).
  useMediaSession({
    track: current && {
      title: voiceTrackTitle(current.author.name, current.groupName),
      artist: total > 1 ? `Vocal ${position} sur ${total}` : undefined,
      artworkUrl: profilePhotoSrc(current.author.avatarUrl),
    },
    // L'annonce fait partie de l'écoute : l'écran verrouillé propose déjà « pause ».
    isPlaying: session?.phase === "announcing" || player.isPlaying,
    controls: {
      play,
      pause,
      seekTo: player.seekTo,
      next: upcoming.length > 0 ? skip : undefined,
      stop,
      getPosition: () =>
        player.durationMs > 0
          ? { durationMs: player.durationMs, positionMs: player.getPositionMs(), rate }
          : null,
    },
  })

  return {
    /** Les vocaux en attente (hors écoute) ; pendant l'écoute, ceux qui restent après celui en cours. */
    pending: upcoming,
    /** Le vocal en cours d'écoute ; `null` hors écoute. */
    current,
    /** Le vocal s'annonce (carillon, nom dit à voix haute) avant d'être lu. */
    isAnnouncing: session?.phase === "announcing",
    /** « Vocal 2 sur 7 ». */
    progress: session ? { position, total } : null,
    /** Les noms sont dits à voix haute avant chaque vocal (`null` : l'appareil ne sait pas parler). */
    announceNames: canSpeak() ? announceNames : null,
    toggleAnnounceNames,
    player,
    start,
    togglePlay,
    skip,
    stop,
  }
}
