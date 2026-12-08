"use client"

import { createContext, use, useEffect, useEffectEvent, useRef, useState } from "react"
import { CHIME_DURATION_MS, HANDOFF_DURATION_MS, playSound } from "@/components/ui-sounds"
import { createAudioMeter, elementSource, type AudioMeter } from "@/components/voice-audio"
import { useCallAudioFocus } from "@/features/call/hooks/use-call-audio-focus"
import { applySink } from "@/features/call/lib/audio-output"
import { callAudioFocus } from "@/features/call/lib/call-audio-focus"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { profilePhotoSrc } from "@/lib/api"
import { closeAudioContext } from "@/lib/audio-context"
import { useMediaSession, voiceTrackTitle } from "@/lib/media-session"
import { canSpeak, prepareVoice, primeSpeech, readAnnouncePreference, speak, wait } from "@/lib/speech"
import { isPlayableAudio } from "../lib/attachments"
import { getResumePositionMs } from "../lib/listen-resume"
import { podcastAnnouncement, podcastIntro, podcastOutro } from "../lib/podcast"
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

/** D'où part l'épisode : tout depuis le début, ou les vocaux pas encore écoutés. */
export type PodcastStart = "beginning" | "unheard"

/** Ce que durera un épisode : son nombre de vocaux et son temps d'écoute (à la vitesse choisie). */
export interface PodcastPlan {
  count: number
  listenMs: number
}

/**
 * Lecture enchaînée : les vocaux non écoutés (importants d'abord), ou le mode
 * podcast (la conversation dans l'ordre, chaque voix annoncée) — tout depuis
 * le début, ou seulement ce qui n'a pas encore été écouté (`from: "unheard"`).
 * `done` : nombre de vocaux déjà passés.
 */
type Sequence =
  | { mode: "unheard"; done: number }
  | { mode: "podcast"; from: PodcastStart; done: number }

interface VoicePlaybackContextValue {
  /** L'utilisateur connecté (« Vous » dans les listes de vocaux). */
  currentUserId: string
  /** Sur ses vocaux envoyés : les avatars de chacun, là où il s'est arrêté d'écouter. */
  showListenerMarks: boolean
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
  /** Place du vocal en cours dans la lecture enchaînée ou dans sa suite de vocaux ; `null` s'il est seul. */
  sequence: SequenceProgress | null
  /**
   * Mode podcast (groupes) : ce que durerait l'épisode selon son départ —
   * `unheard` est `null` s'il n'y a rien à rattraper, ou si c'est tout l'épisode.
   * `null` : pas d'épisode possible (entre amis, ou moins de deux vocaux).
   */
  podcast: { beginning: PodcastPlan; unheard: PodcastPlan | null } | null
  /** Le mode podcast est en cours. */
  isPodcast: boolean
  /**
   * Lance l'épisode, dans le geste de l'utilisateur (le carillon et la voix y
   * sont autorisés). `atAttachmentId` : le vocal choisi pour commencer.
   */
  startPodcast: (from: PodcastStart, atAttachmentId?: string) => void
  /** Ce qu'il reste à écouter si l'épisode (complet) commence à ce vocal. */
  podcastPlanFrom: (attachmentId: string) => PodcastPlan
  /**
   * On choisit, dans la conversation, le vocal par lequel commencer l'épisode :
   * chaque vocal propose « Commencer ici » (voir `PodcastStartTarget`).
   */
  isChoosingPodcastStart: boolean
  choosePodcastStart: () => void
  cancelChoosingPodcastStart: () => void
  /** Passe au vocal suivant (celui en cours reste « non écouté »). */
  skipToNext: () => void
  /** Un vocal suit celui en cours (dans sa suite, ou dans la lecture enchaînée). */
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

/** La tonalité entre deux vocaux : bien audible, sans couvrir la voix qui suit. */
const HANDOFF_VOLUME = 0.7
/** Un souffle après la tonalité (et l'annonce), avant la voix suivante. */
const HANDOFF_BREATH_MS = 250
/** Le son de fin, avant le mot de fin de l'épisode. */
const DONE_DURATION_MS = 800
/** Il faut au moins deux vocaux pour en faire un épisode. */
const PODCAST_MIN_VOICES = 2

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
  /** Montrer, sur ses vocaux envoyés, où en est chacun (petit groupe, voir `MAX_GROUP_LISTENER_AVATARS_DISPLAY`). */
  showListenerMarks: boolean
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
 * - un vocal fini passe au suivant tant qu'ils se suivent dans la conversation
 *   (une suite de vocaux, sans autre message entre eux), écoutés ou non ;
 * - « Écouter les vocaux » (`playUnheard`) joue tous les non écoutés à la
 *   suite, même séparés par d'autres messages, avec sa progression (`sequence`) :
 *   les vocaux marqués importants d'abord, puis les autres ;
 * - le mode podcast (`startPodcast`, en groupe) joue toute la conversation
 *   d'une traite, ses vocaux et ceux des autres, dans l'ordre : un carillon
 *   ouvre l'épisode, chaque changement de voix est annoncé (`lib/podcast`).
 */
export function VoicePlaybackProvider({
  messages,
  currentUserId,
  groupName,
  showListenerMarks,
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
  /** On choisit dans la conversation le vocal par lequel commencer l'épisode. */
  const [isChoosingPodcastStart, setIsChoosingPodcastStart] = useState(false)
  /** Lecture enchaînée en cours (« Écouter les vocaux », mode podcast) ; `null` sinon. */
  const [sequence, setSequence] = useState<Sequence | null>(null)
  /**
   * Le passage au vocal suivant (tonalité, annonce, souffle), ou le mot de fin
   * de l'épisode : interrompu par tout autre geste.
   */
  const handoffRef = useRef<AbortController | null>(null)
  /** Le vocal atteint par enchaînement : à sa fin, s'il n'y a plus de suite, le son de fin. */
  const chainedIdRef = useRef<string | null>(null)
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
      handoffRef.current?.abort()
      window.removeEventListener("pointerdown", wake, true)
      window.removeEventListener("keydown", wake, true)
      meterRef.current?.disconnect()
      meterRef.current = null
      // Oublié une fois fermé : un remontage (mode strict) en recrée un neuf.
      if (audioContextRef.current) closeAudioContext(audioContextRef.current)
      audioContextRef.current = null
    }
  }, [])

  // Le son des vocaux traverse ce contexte : en plein appel, il sort là où sort
  // l'appel (à l'oreille s'il est à l'écouteur) ; hors appel, sur la sortie par défaut.
  const outputSinkId = useCallAudioFocus().output?.sinkId ?? ""
  useEffect(() => {
    if (audioContextRef.current) void applySink(audioContextRef.current, outputSinkId)
  }, [outputSinkId])

  /** Branche la mesure du son sur le vocal en cours (sans effet si impossible). */
  function meter(element: HTMLAudioElement) {
    const context = audioContextRef.current
    if (!context) return
    void applySink(context, outputSinkId)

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

  /** Interrompt le passage au vocal suivant (ou le mot de fin) ; `true` s'il était en cours. */
  function cancelHandoff() {
    const handoff = handoffRef.current
    if (!handoff) return false
    handoff.abort()
    handoffRef.current = null
    return true
  }

  /** Commence une étape annulable (passage, mot de fin) ; l'éventuelle précédente s'arrête. */
  function beginHandoff() {
    cancelHandoff()
    const controller = new AbortController()
    handoffRef.current = controller
    return controller.signal
  }

  /**
   * Passe au vocal `next` : un son (la tonalité de passage, ou le carillon qui
   * ouvre un épisode), l'annonce éventuelle (« Tom, 20 minutes plus tard »),
   * un souffle, puis la voix. Il s'affiche (mini-lecteur, écran verrouillé)
   * dès le son ; une pause, un arrêt ou un autre vocal lancé interrompent tout.
   */
  async function handOffTo(next: VoiceItem, { opening = false, announcement = null as string | null } = {}) {
    const signal = beginHandoff()
    chainedIdRef.current = next.attachmentId
    setNowPlaying({ attachmentId: next.attachmentId, author: next.message.author, isPlaying: true })
    playersRef.current.get(next.attachmentId)?.reveal()

    // En plein appel, l'appel reste baissé pendant la tonalité et l'annonce.
    const releaseCall = callAudioFocus.hold()
    try {
      playSound(opening ? "chime" : "handoff", HANDOFF_VOLUME)
      await wait(opening ? CHIME_DURATION_MS : HANDOFF_DURATION_MS, signal)
      if (announcement) await speak(announcement, signal)
      await wait(HANDOFF_BREATH_MS, signal)
      if (signal.aborted) return

      handoffRef.current = null
      playItem(next.attachmentId)
    } finally {
      releaseCall()
    }
  }

  /** Les noms sont annoncés à voix haute (réglage de l'appareil, partagé avec la file de l'accueil). */
  function shouldAnnounce() {
    return canSpeak() && readAnnouncePreference()
  }

  function handlePlay(attachmentId: string, element: HTMLAudioElement) {
    // Un vocal lancé pendant la tonalité la remplace.
    cancelHandoff()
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

  // Les suites de vocaux : des vocaux côte à côte dans la conversation, sans
  // rien entre eux (ni texte, ni trace d'appel), tous reçus ou tous envoyés.
  // Lancer l'un d'eux enchaîne les suivants, déjà écoutés ou non.
  const messageIndex = new Map(messages.map((message, index) => [message.id, index]))
  const isOwn = (item: VoiceItem) => item.message.author.id === currentUserId
  function follows(previous: VoiceItem, item: VoiceItem) {
    if (previous.message === item.message) return true
    return (
      messageIndex.get(item.message.id) === (messageIndex.get(previous.message.id) ?? -2) + 1 &&
      isOwn(previous) === isOwn(item)
    )
  }
  const runOf = new Map<string, VoiceItem[]>()
  let run: VoiceItem[] = []
  queue.forEach((item, index) => {
    if (index === 0 || !follows(queue[index - 1], item)) run = []
    run.push(item)
    runOf.set(item.attachmentId, run)
  })

  /** Les vocaux qui suivent celui-ci dans sa suite. */
  function restOfRun(attachmentId: string) {
    const items = runOf.get(attachmentId) ?? []
    return items.slice(items.findIndex((item) => item.attachmentId === attachmentId) + 1)
  }

  /** Les non écoutés qui suivent celui en cours, dans l'ordre de la lecture enchaînée. */
  function unheardAfter(attachmentId: string) {
    const index = sequenceQueue.findIndex((item) => item.attachmentId === attachmentId)
    return index === -1 ? [] : sequenceQueue.slice(index + 1).filter((item) => isUnheard(item.message))
  }

  /**
   * Les vocaux de l'épisode qui suivent celui-ci, dans l'ordre de la
   * conversation : tous, ou, quand on rattrape, ceux pas encore écoutés — lu
   * à chaque passage, un vocal écouté ailleurs entre-temps (file de l'accueil,
   * autre écran) n'est donc jamais rejoué.
   */
  function episodeAfter(attachmentId: string, from: PodcastStart) {
    const index = queue.findIndex((item) => item.attachmentId === attachmentId)
    if (index === -1) return []
    const rest = queue.slice(index + 1)
    return from === "unheard" ? rest.filter((item) => isUnheard(item.message)) : rest
  }

  /**
   * Ce qui suit le vocal en cours : en mode podcast, la suite de l'épisode ;
   * en écoute des non écoutés, ceux-ci où qu'ils soient (importants d'abord) ;
   * sinon, le reste de sa suite.
   */
  function upcomingAfter(attachmentId: string) {
    if (sequence?.mode === "podcast") return episodeAfter(attachmentId, sequence.from)
    if (sequence?.mode === "unheard") return unheardAfter(attachmentId)
    return restOfRun(attachmentId)
  }

  const upcoming = nowPlaying ? upcomingAfter(nowPlaying.attachmentId) : []

  function nextAfter(attachmentId: string): VoiceItem | undefined {
    return upcomingAfter(attachmentId)[0]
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
      setSequence((current) => current && { ...current, done: current.done + 1 })
      void handOffTo(next, { announcement: current ? podcastStep(current, next) : null })
      return
    }
    // Fin d'une série de vocaux enchaînés (pas d'un vocal écouté seul) : on l'entend.
    if (chainedIdRef.current === attachmentId) playSound("done", HANDOFF_VOLUME)
    // Fin de l'épisode : le mot de fin, après le son.
    if (sequence?.mode === "podcast" && groupName && shouldAnnounce()) void sayAfterDone(podcastOutro(groupName))
    chainedIdRef.current = null
    setSequence(null)
    setNowPlaying(null)
  }

  /** Dit `text` une fois le son de fin passé ; un vocal lancé entre-temps le fait taire. */
  async function sayAfterDone(text: string) {
    const signal = beginHandoff()
    await wait(DONE_DURATION_MS, signal)
    await speak(text, signal)
    if (handoffRef.current?.signal === signal) handoffRef.current = null
  }

  /** En mode podcast, ce qui se dit avant `next` (qui suit `previous`) ; `null` sinon. */
  function podcastStep(previous: VoiceItem, next: VoiceItem) {
    if (sequence?.mode !== "podcast" || !shouldAnnounce()) return null
    // Sa place : ceux déjà passés, celui qui finit, puis lui.
    const position = sequence.done + 2
    return podcastAnnouncement({
      message: next.message,
      previous: previous.message,
      position,
      total: position + episodeAfter(next.attachmentId, sequence.from).length,
      currentUserId,
    })
  }

  function playUnheard() {
    const first = unheardItems[0]
    if (!first) return
    cancelHandoff()
    if (nowPlaying && nowPlaying.attachmentId !== first.attachmentId) {
      playersRef.current.get(nowPlaying.attachmentId)?.pause()
    }
    setSequence({ mode: "unheard", done: 0 })
    playItem(first.attachmentId)
  }

  // Le mode podcast : en groupe, dès deux vocaux. L'épisode reprend tout depuis
  // le début, ou rattrape la discussion : seulement les vocaux pas encore
  // écoutés, où qu'on les ait écoutés (ici, depuis la file de l'accueil…),
  // dans l'ordre. Rattraper n'est proposé que s'il diffère de tout l'épisode.
  const unheardInOrder = queue.filter((item) => isUnheard(item.message))
  const podcastFrom = {
    beginning: queue,
    unheard: unheardInOrder.length < queue.length ? unheardInOrder : [],
  } satisfies Record<PodcastStart, VoiceItem[]>
  const isPodcastAvailable = groupName !== null && queue.length >= PODCAST_MIN_VOICES

  /** La durée d'écoute de ces vocaux, à la vitesse choisie. */
  function listenMsOf(items: VoiceItem[]) {
    const totalMs = items.reduce((sum, item) => {
      const attachment = item.message.attachments.find((entry) => entry.id === item.attachmentId)
      return sum + (attachment?.voice?.durationMs ?? 0)
    }, 0)
    return totalMs / rate
  }

  // La voix la plus naturelle se choisit d'avance : l'ouverture de l'épisode n'attend pas.
  useEffect(() => {
    if (isPodcastAvailable) prepareVoice()
  }, [isPodcastAvailable])

  /** Les vocaux de l'épisode, à partir de `atAttachmentId` s'il est donné (et en fait partie). */
  function episodeItems(from: PodcastStart, atAttachmentId?: string) {
    const items = podcastFrom[from]
    if (!atAttachmentId) return items
    const index = items.findIndex((item) => item.attachmentId === atAttachmentId)
    return index === -1 ? [] : items.slice(index)
  }

  function podcastPlanFrom(attachmentId: string): PodcastPlan {
    const items = episodeItems("beginning", attachmentId)
    return { count: items.length, listenMs: listenMsOf(items) }
  }

  function startPodcast(from: PodcastStart, atAttachmentId?: string) {
    const items = episodeItems(from, atAttachmentId)
    const first = items[0]
    if (!isPodcastAvailable || !groupName || !first) return

    setIsChoosingPodcastStart(false)
    // Dans le geste : la synthèse vocale est débloquée pour tout l'épisode.
    primeSpeech()
    if (nowPlaying) playersRef.current.get(nowPlaying.attachmentId)?.pause()
    setSequence({ mode: "podcast", from, done: 0 })
    void handOffTo(first, {
      opening: true,
      announcement: shouldAnnounce()
        ? podcastIntro({
            groupName,
            first: first.message,
            total: items.length,
            listenMs: listenMsOf(items),
            isCatchUp: from === "unheard",
            isFromChosenVoice: first !== podcastFrom[from][0],
            currentUserId,
          })
        : null,
    })
  }

  function skipToNext() {
    const next = upcoming[0]
    if (!nowPlaying || !next) return
    cancelHandoff()
    playersRef.current.get(nowPlaying.attachmentId)?.pause()
    setSequence((current) => current && { ...current, done: current.done + 1 })
    playItem(next.attachmentId)
  }

  // « Vocal 2 sur 5 » : en lecture enchaînée, ceux déjà passés, celui en cours et
  // les non écoutés qui suivent ; sinon, sa place dans sa suite de vocaux.
  const currentRun = nowPlaying ? (runOf.get(nowPlaying.attachmentId) ?? []) : []
  const sequenceProgress: SequenceProgress | null =
    sequence && nowPlaying
      ? { position: sequence.done + 1, total: sequence.done + 1 + upcoming.length }
      : currentRun.length > 1
        ? { position: currentRun.length - upcoming.length, total: currentRun.length }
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

  /** Pause ; pendant la tonalité, le vocal suivant attend, prêt, qu'on le relance. */
  function pauseNowPlaying() {
    if (cancelHandoff()) {
      setNowPlaying((current) => current && { ...current, isPlaying: false })
      return
    }
    if (nowPlaying) playersRef.current.get(nowPlaying.attachmentId)?.pause()
  }

  function toggleNowPlaying() {
    if (!nowPlaying) return
    if (nowPlaying.isPlaying) pauseNowPlaying()
    else playersRef.current.get(nowPlaying.attachmentId)?.play()
  }

  function stop() {
    cancelHandoff()
    chainedIdRef.current = null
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
              ? `${sequence?.mode === "podcast" ? "Podcast · " : ""}Vocal ${sequenceProgress.position} sur ${sequenceProgress.total}`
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
      pause: pauseNowPlaying,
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
        currentUserId,
        showListenerMarks,
        voices: queue,
        getPlayer: (attachmentId) => playersRef.current.get(attachmentId),
        rate,
        cycleRate,
        nowPlaying,
        unheardCount: unheardItems.length,
        playUnheard,
        sequence: sequenceProgress,
        podcast: isPodcastAvailable
          ? {
              beginning: { count: podcastFrom.beginning.length, listenMs: listenMsOf(podcastFrom.beginning) },
              unheard:
                podcastFrom.unheard.length > 0
                  ? { count: podcastFrom.unheard.length, listenMs: listenMsOf(podcastFrom.unheard) }
                  : null,
            }
          : null,
        isPodcast: sequence?.mode === "podcast",
        startPodcast,
        podcastPlanFrom,
        isChoosingPodcastStart: isChoosingPodcastStart && isPodcastAvailable,
        choosePodcastStart: () => setIsChoosingPodcastStart(true),
        cancelChoosingPodcastStart: () => setIsChoosingPodcastStart(false),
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
