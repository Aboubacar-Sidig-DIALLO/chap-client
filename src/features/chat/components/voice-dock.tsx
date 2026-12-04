"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import {
  ArrowLeft01Icon,
  Add01Icon,
  ArrowUp01Icon,
  Clock01Icon,
  HeadphonesIcon,
  KeyboardIcon,
  SquareLock02Icon,
  SquareUnlock02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion, useTransform, type MotionValue } from "motion/react"
import { AnimateIcon } from "@animate-ui/react/icons"
import {
  blur,
  ReducedMotionConfig,
  scale,
  spring,
  transition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { ArrowUp02 } from "@/components/animate-ui/icons/hugeicons/arrow-up-02"
import { Delete02 } from "@/components/animate-ui/icons/hugeicons/delete-02"
import { Mic } from "@/components/animate-ui/icons/hugeicons/mic"
import { Pause } from "@/components/animate-ui/icons/hugeicons/pause"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import { useTalkie } from "@/features/talkie/components/talkie-provider"
import { formatHearers, formatPresent, formatQuiet } from "@/features/talkie/lib/labels"
import type { OutgoingTalk } from "@/features/talkie/types"
import { TogetherIcon } from "@/features/together/components/together-icon"
import { useStreamLevel } from "../hooks/use-audio-level"
import { useAudioPlayer } from "../hooks/use-audio-player"
import { useIsTouchDevice } from "../hooks/use-media-query"
import { usePushToTalk } from "../hooks/use-push-to-talk"
import { useVoiceRecorder } from "../hooks/use-voice-recorder"
import { COMPOSER_LAYOUT_IDS } from "../lib/composer-layout"
import { uploadAttachment } from "../lib/attachments"
import { MAX_VOICE_DURATION_MS, MIN_VOICE_DURATION_MS } from "../lib/config"
import { formatDuration } from "../lib/format"
import { createId } from "../lib/id"
import { canContinue, concatRecordings } from "../lib/voice-concat"
import { useVoiceDraft, voiceDrafts, type VoiceDraft } from "../lib/voice-drafts"
import type { VoiceRecording } from "../lib/voice-recording"
import type { Attachment, SendHandler } from "../types"
import { ImportantMark } from "./important-flag"
import { ViewOnceIcon } from "./view-once-icon"
import { VoiceHalo, type VoiceHaloTone } from "./voice-halo"
import { VoiceReviewCard } from "./voice-review-card"
import { useVoicePlayback } from "./voice-playback"

/** Diamètre du bouton micro (px) : l'action principale de l'application. */
const MIC_SIZE = 68
/** En mode simplifié, l'orbe est la seule chose à trouver : bien plus grand. */
const SIMPLE_MIC_SIZE = 108

/** Ce que fait le bouton micro, et donc l'icône qu'il montre. */
type MicIcon = "mic" | "cancel" | "send" | "review" | "sending" | "play" | "pause"

type Problem =
  | { kind: "restart"; message: string }
  | { kind: "resend"; message: string; recording: VoiceRecording; id: string }

/** Après l'envoi d'un vocal, le délai pendant lequel maintenir l'orbe le complète. */
const EXTEND_WINDOW_MS = 10_000
/** Le temps de lire un mot sous l'orbe (« Déjà écouté : envoyé à part »). */
const NOTICE_MS = 3500

/** Le dernier vocal envoyé, qu'on peut encore compléter (voir `EXTEND_WINDOW_MS`). */
interface LastVoice {
  id: string
  recording: VoiceRecording
  sentAt: number
}

/** Le vocal qui vient de partir : sa fenêtre pour être complété s'ouvre maintenant. */
function justSent(id: string, recording: VoiceRecording): LastVoice {
  return { id, recording, sentAt: Date.now() }
}

/** La fenêtre de ce vocal est encore ouverte. */
function isStillExtendable(voice: LastVoice | null): voice is LastVoice {
  return voice !== null && Date.now() - voice.sentAt < EXTEND_WINDOW_MS
}

interface VoiceDockProps {
  /**
   * La conversation (`conversationKey`) : son vocal non envoyé y est gardé en
   * mémoire. La quitter en pleine réécoute ou en plein enregistrement ne le
   * perd pas : on le retrouve au retour, « Vocal non envoyé ».
   */
  draftKey: string
  /** `id` : celui du direct (talkie-walkie) que ce vocal prolonge. */
  onSend: SendHandler
  /**
   * Complète un vocal déjà envoyé par sa version complète (déjà envoyée) ;
   * renvoie l'erreur (déjà écouté…), ou `null`. Absent : jamais proposé.
   */
  onExtend?: (messageId: string, attachment: Attachment) => Promise<string | null>
  /** Change quand un autre message part (écrit) : le dernier vocal n'est plus le dernier. */
  extendWindowKey?: number
  /**
   * Préférence du profil « Toujours réécouter avant d'envoyer » : en mains
   * libres, toucher l'orbe (ou atteindre la durée maximale) mène à la
   * réécoute au lieu d'envoyer. Maintenir puis relâcher envoie toujours.
   */
  alwaysReview?: boolean
  /** Prévient les autres participants qu'un vocal s'enregistre. */
  onRecordingChange?: (isRecording: boolean) => void
  /** Passe au clavier (message écrit) ; absent si l'écrit est interdit. */
  onOpenKeyboard?: () => void
  /** Boutons secondaires à gauche au repos (pièce jointe, selfie). */
  leading: React.ReactNode
  /**
   * Options du prochain vocal, à gauche puis à droite au repos (vue unique ;
   * écoute ensemble, important, heure d'envoi). Verrouillées tant que
   * maintenir l'orbe complète le vocal précédent : elles ne s'y appliqueraient pas.
   */
  leadingOptions?: React.ReactNode
  trailingOptions?: React.ReactNode
  /**
   * Le prochain vocal sera à écoute unique : il ne part pas en direct (on
   * l'entendrait sans l'ouvrir) et l'orbe porte le symbole de la vue unique.
   */
  isViewOnce?: boolean
  /**
   * Le prochain vocal est programmé pour plus tard : il ne part pas en direct
   * non plus, et l'orbe porte une horloge.
   */
  isScheduled?: boolean
  /** Le prochain vocal est marqué important : un « ! » sur l'orbe. */
  isImportant?: boolean
  /**
   * Le prochain vocal est « à écouter ensemble » : il part scellé, donc
   * jamais en direct (on l'entendrait avant son lancement), et ne se complète
   * pas. Un casque sur l'orbe.
   */
  isTogether?: boolean
  /**
   * Mode simplifié : un orbe bien plus grand qui porte le chronomètre, des
   * consignes « touchez » plutôt que « maintenez », et de chaque côté au plus
   * un bouton, nommé en toutes lettres (ni pause, ni réécoute à part).
   */
  isSimple?: boolean
  disabled?: boolean
}

/**
 * Le dock vocal, cœur de l'application : un orbe flottant qui est à la fois
 * le bouton « maintenir pour parler » et la voix de la conversation. Il écoute
 * le micro pendant un enregistrement et s'anime avec le vocal en cours de lecture.
 *
 * Talkie-walkie : si quelqu'un d'autre a la conversation ouverte, il entend
 * votre voix en direct pendant que vous parlez ; le vocal part ensuite pour
 * tous (déjà « écouté » par ceux qui l'ont entendu en direct).
 *
 * Réécoute : en mains libres, un bouton casque arrête sans envoyer pour
 * s'écouter (l'orbe devient lecture / pause), puis envoyer ou jeter le vocal,
 * ou le reprendre : la suite s'ajoute au même vocal (« Reprendre »).
 * En direct, ce geste coupe aussi le talkie : le vocal partira ensuite comme
 * un message ordinaire, après réécoute.
 *
 * Pause : en mains libres, le chronomètre est aussi un bouton ⏸ / ▶ pour
 * chercher ses mots puis continuer le même vocal (la pause n'y laisse ni
 * blanc, ni trace dans l'onde). Envoyer ou réécouter reste possible en pause.
 */
export function VoiceDock({
  draftKey,
  onSend,
  onExtend,
  extendWindowKey,
  alwaysReview = false,
  onRecordingChange,
  onOpenKeyboard,
  leading,
  leadingOptions,
  trailingOptions,
  isViewOnce = false,
  isScheduled = false,
  isImportant = false,
  isTogether = false,
  isSimple = false,
  disabled,
}: VoiceDockProps) {
  /** Ni vue unique, ni envoi programmé, ni écoute ensemble : le vocal peut s'entendre en direct. */
  const canGoLive = !isViewOnce && !isScheduled && !isTogether
  const playback = useVoicePlayback()
  const talkie = useTalkie()
  const { session: talkieSession } = talkie
  /** Id du vocal en cours d'enregistrement, partagé avec son direct. */
  const talkIdRef = useRef<string | null>(null)
  const [mode, setMode] = useState<"hold" | "locked">("locked")
  const [isCancelArmed, setIsCancelArmed] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  /**
   * Le vocal mis de côté pour être réécouté. Il est gardé hors de la page
   * (`voiceDrafts`) : la quitter ne le perd pas, on le retrouve au retour.
   */
  const review = useVoiceDraft(draftKey)
  /** La suite d'une reprise rejoint le vocal réécouté (quelques instants). */
  const [isJoining, setIsJoining] = useState(false)
  const uploadRef = useRef<AbortController | null>(null)
  /** Le dernier vocal envoyé, qu'un nouvel appui sur l'orbe complète encore (quelques secondes). */
  const [lastVoice, setLastVoice] = useState<LastVoice | null>(null)
  /**
   * Le vocal que l'enregistrement en cours complète, choisi au moment de
   * maintenir l'orbe. Une référence : le relâchement de l'orbe la lit à jour.
   */
  const extendTargetRef = useRef<LastVoice | null>(null)
  /** L'enregistrement en cours est la suite du dernier vocal (pour la consigne). */
  const [isExtending, setIsExtending] = useState(false)
  /** Un mot bref sous l'orbe (« Déjà écouté : envoyé à part »). */
  const [notice, setNotice] = useState<string | null>(null)

  // Un message écrit est parti entre-temps : la fenêtre se referme.
  const [seenWindowKey, setSeenWindowKey] = useState(extendWindowKey)
  if (seenWindowKey !== extendWindowKey) {
    setSeenWindowKey(extendWindowKey)
    setLastVoice(null)
  }

  // La fenêtre se referme d'elle-même au bout de quelques secondes.
  useEffect(() => {
    if (!lastVoice) return
    const timeout = setTimeout(() => setLastVoice(null), lastVoice.sentAt + EXTEND_WINDOW_MS - Date.now())
    return () => clearTimeout(timeout)
  }, [lastVoice])

  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => setNotice(null), NOTICE_MS)
    return () => clearTimeout(timeout)
  }, [notice])

  const recorder = useVoiceRecorder({
    maxDurationMs: MAX_VOICE_DURATION_MS,
    // Durée maximale atteinte : le vocal part tout seul (ou, en mains libres
    // pour qui aime se réécouter, s'arrête pour la réécoute).
    onMaxDuration: () => void (mode === "locked" && alwaysReview ? stopForReview() : finish()),
    // On quitte la conversation en plein enregistrement : le vocal est gardé, comme en réécoute.
    onInterrupted: (pending) => void keepInterrupted(pending, review),
  })
  const microphoneLevel = useStreamLevel(recorder.stream)

  // Le lecteur de la réécoute : un vocal reçu en cours de lecture se met en pause.
  const preview = useAudioPlayer({
    source: review?.url,
    knownDurationMs: review?.recording.durationMs,
    rate: 1,
    onPlay: () => {
      if (playback.nowPlaying?.isPlaying) playback.toggleNowPlaying()
    },
  })

  const isActive = recorder.status !== "idle"
  /** Le micro capte la voix (pas pendant une pause : les autres ne voient plus « enregistre… »). */
  const isRecording = recorder.status === "recording"
  const isPaused = recorder.status === "paused"
  /** Un vocal est en cours, capté ou en pause : il peut être envoyé ou réécouté. */
  const hasRecording = isRecording || isPaused
  const isHolding = isActive && mode === "hold"

  // Fermeture pendant l'envoi : on l'annule.
  useEffect(() => () => uploadRef.current?.abort(), [])

  /** Remplace le vocal réécouté (`null` : envoyé ou jeté) ; l'ancien fichier est libéré. */
  function replaceReview(recording: VoiceRecording | null) {
    voiceDrafts.set(
      draftKey,
      recording && { recording, url: URL.createObjectURL(recording.file), wasKept: false }
    )
  }

  // On quitte la conversation en pleine réécoute : le vocal reste, signalé au retour.
  useEffect(() => () => voiceDrafts.markKept(draftKey), [draftKey])

  // Recharger ou fermer l'onglet en plein enregistrement le perdrait (le navigateur
  // coupe le micro avant que le fichier existe) : il demande d'abord confirmation.
  // En réécoute, rien à craindre : le vocal est déjà gardé sur l'appareil.
  useEffect(() => {
    if (!isActive) return
    function confirmLeave(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    window.addEventListener("beforeunload", confirmLeave)
    return () => window.removeEventListener("beforeunload", confirmLeave)
  }, [isActive])

  // Téléphone et tablette : passer à une autre application, verrouiller l'écran ou
  // fermer l'onglet ne préviennent pas (pas de confirmation), le micro y est coupé
  // et la page peut être fermée par le système à tout moment. Dès que la page
  // passe en arrière-plan, le vocal en cours est donc terminé et gardé sur
  // l'appareil : on le retrouve en réécoute, « Vocal non envoyé ».
  // (Sur ordinateur, un onglet en arrière-plan continue d'enregistrer.)
  const isTouchDevice = useIsTouchDevice()
  const keepOnHide = useEffectEvent(async () => {
    if (recorder.status === "starting") return cancel()
    if (!hasRecording) return
    await stopForReview()
    voiceDrafts.markKept(draftKey)
  })
  useEffect(() => {
    if (!isTouchDevice) return
    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") void keepOnHide()
    }
    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange)
  }, [isTouchDevice])

  /**
   * La conversation s'est fermée en plein enregistrement : il se termine
   * (micro libéré) et devient le vocal en attente, comme s'il avait été mis
   * en réécoute. La suite d'une reprise rejoint le vocal réécouté (`base`) ;
   * si l'assemblage échoue, celui-ci reste tel quel. Trop court, rien n'est gardé.
   */
  async function keepInterrupted(pending: Promise<VoiceRecording>, base: VoiceDraft | null) {
    try {
      const recording = await pending
      const full = base ? await concatRecordings(base.recording, recording) : recording
      if (full.durationMs < MIN_VOICE_DURATION_MS) return
      // Revenu entre-temps, on a déjà fait autre chose de ce vocal : on n'y touche pas.
      if (voiceDrafts.get(draftKey)?.url !== base?.url) return
      voiceDrafts.set(draftKey, { recording: full, url: URL.createObjectURL(full.file), wasKept: true })
    } catch {
      // Enregistrement illisible : le vocal réécouté, s'il y en avait un, reste tel quel.
    }
  }

  // Une seule voix à la fois : un vocal de la conversation lancé met la réécoute en pause.
  const isConversationPlaying = playback.nowPlaying?.isPlaying ?? false
  const pausePreview = useEffectEvent(() => preview.pause())
  useEffect(() => {
    if (isConversationPlaying) pausePreview()
  }, [isConversationPlaying])

  // Micro ouvert : la voix part aussi en direct, si la parole a été demandée.
  useEffect(() => {
    if (recorder.stream) return talkieSession.capture(recorder.stream)
  }, [recorder.stream, talkieSession])

  // Micro refusé ou introuvable : il n'y aura ni direct, ni vocal.
  useEffect(() => {
    if (recorder.error) talkieSession.end({ cancelled: true })
  }, [recorder.error, talkieSession])

  // Fermé en pleine prise de parole : on rend la parole.
  useEffect(() => () => talkieSession.end({ cancelled: true }), [talkieSession])

  // « Alice enregistre un vocal… » chez les autres, le temps de l'enregistrement.
  const wasRecordingRef = useRef(false)
  const reportRecording = useEffectEvent((value: boolean) => onRecordingChange?.(value))
  useEffect(() => {
    if (isRecording !== wasRecordingRef.current) reportRecording(isRecording)
    wasRecordingRef.current = isRecording
  }, [isRecording])
  useEffect(() => () => {
    if (wasRecordingRef.current) reportRecording(false)
  }, [])

  /**
   * Envoie le vocal ; `extending` : celui qu'il complète, si l'on a maintenu
   * l'orbe juste après l'avoir envoyé. Déjà écouté (ou trop long ensemble),
   * il part à part, sans rien perdre.
   */
  async function send(recording: VoiceRecording, id: string, extending: LastVoice | null = null) {
    const controller = new AbortController()
    uploadRef.current = controller
    setProblem(null)
    setIsSending(true)

    try {
      if (extending && (await extend(extending, recording, controller.signal))) return

      const attachment = await uploadAttachment(recording.file, {
        signal: controller.signal,
        voice: { durationMs: recording.durationMs, waveform: recording.waveform },
      })
      const result = await onSend("", [attachment], { id })
      if (result === false) {
        setProblem({ kind: "resend", message: "Le vocal n'a pas pu être programmé", recording, id })
      } else if (onExtend && canGoLive) {
        // Parti à l'instant : maintenir l'orbe dans les secondes qui suivent le complète.
        setLastVoice(justSent(id, recording))
      }
    } catch (uploadError) {
      if (uploadError instanceof Error && uploadError.name !== "AbortError") {
        setProblem({ kind: "resend", message: uploadError.message, recording, id })
      }
    } finally {
      if (uploadRef.current === controller) setIsSending(false)
    }
  }

  /**
   * Complète `target` : les deux vocaux sont réunis en un seul fichier, qui
   * remplace le premier dans le même message. `false` s'il faut l'envoyer à
   * part (déjà écouté, trop long ensemble, assemblage impossible).
   */
  async function extend(target: LastVoice, recording: VoiceRecording, signal: AbortSignal) {
    if (!onExtend) return false
    if (target.recording.durationMs + recording.durationMs > MAX_VOICE_DURATION_MS) {
      setNotice("Trop long ensemble : envoyé à part")
      return false
    }
    try {
      const combined = await concatRecordings(target.recording, recording)
      const attachment = await uploadAttachment(combined.file, {
        signal,
        voice: { durationMs: combined.durationMs, waveform: combined.waveform },
      })
      if (await onExtend(target.id, attachment)) {
        setNotice("Déjà écouté : envoyé à part")
        return false
      }
      // Complété : on peut encore y ajouter une suite, quelques secondes.
      setLastVoice(justSent(target.id, combined))
      setNotice("Ajouté à votre vocal")
      return true
    } catch (extendError) {
      // Envoi annulé : rien ne part. Sinon (assemblage impossible…), il part à part.
      if (extendError instanceof Error && extendError.name === "AbortError") throw extendError
      return false
    }
  }

  /** Le vocal que complète l'enregistrement, oublié une fois utilisé. */
  function takeExtendTarget() {
    const target = extendTargetRef.current
    extendTargetRef.current = null
    setIsExtending(false)
    return target
  }

  /** L'id du vocal en cours, oublié une fois utilisé (le suivant en aura un nouveau). */
  function takeTalkId() {
    const id = talkIdRef.current ?? createId()
    talkIdRef.current = null
    return id
  }

  /**
   * Arrête le micro. En reprise, la suite rejoint la fin du vocal réécouté :
   * un seul vocal. Si l'assemblage échoue, rien n'est perdu : le vocal
   * réécouté reste tel quel (`null`), et on le dit.
   */
  async function stopRecording(): Promise<VoiceRecording | null> {
    const recording = await recorder.stop()
    if (!recording || !review) return recording

    setIsJoining(true)
    try {
      return await concatRecordings(review.recording, recording)
    } catch {
      setProblem({ kind: "restart", message: "La suite n'a pas pu être ajoutée : votre vocal est resté tel quel" })
      return null
    } finally {
      setIsJoining(false)
    }
  }

  async function finish() {
    setMode("locked")
    setIsCancelArmed(false)
    const id = takeTalkId()
    const recording = await stopRecording()
    const isTooShort = !recording || recording.durationMs < MIN_VOICE_DURATION_MS
    // Pas de vocal à suivre : le direct est annoncé comme annulé.
    talkieSession.end({ cancelled: isTooShort })
    if (!recording) return

    const extending = takeExtendTarget()
    if (isTooShort) {
      setProblem({ kind: "restart", message: "Message vocal trop court — maintenez un peu plus longtemps" })
      return
    }
    // Une reprise part entière : le vocal réécouté et sa suite ne font qu'un.
    replaceReview(null)
    await send(recording, id, extending)
  }

  /** Abandonne l'enregistrement ; en reprise, seule la suite s'efface : retour à la réécoute. */
  function cancel() {
    talkieSession.end({ cancelled: true })
    takeTalkId()
    recorder.cancel()
    setIsCancelArmed(false)
    setMode("locked")
    if (!review) takeExtendTarget()
  }

  /**
   * Arrête l'enregistrement sans l'envoyer, pour le réécouter. La parole
   * demandée (hors direct) est rendue : le vocal partira plus tard, comme un
   * vocal ordinaire, avec son propre id.
   */
  async function stopForReview() {
    setMode("locked")
    setIsCancelArmed(false)
    talkieSession.end({ cancelled: true })
    takeTalkId()
    const recording = await stopRecording()
    if (!recording) return
    if (recording.durationMs < MIN_VOICE_DURATION_MS) {
      setProblem({ kind: "restart", message: "Message vocal trop court — enregistrez un peu plus longtemps" })
      return
    }
    replaceReview(recording)
  }

  /**
   * « Reprendre » : la suite s'enregistre à la fin du vocal réécouté, au lieu
   * de tout recommencer. Il reste de côté le temps de la suite (l'annuler y
   * ramène). Comme la réécoute, la suite ne part pas en direct.
   */
  function resumeReview() {
    if (!review) return
    navigator.vibrate?.(10)
    preview.pause()
    setProblem(null)
    setNotice(null)
    setMode("locked")
    void recorder.start({ offsetMs: review.recording.durationMs })
  }

  /**
   * ⏸ pour chercher ses mots, ▶ pour reprendre le même vocal. En direct, la
   * pause coupe le talkie (comme la réécoute) : on n'entendrait qu'un silence,
   * et le vocal partira ensuite comme un message ordinaire, avec son propre id.
   */
  function togglePause() {
    navigator.vibrate?.(10)
    if (isPaused) {
      recorder.resume()
      return
    }
    talkieSession.end({ cancelled: true })
    takeTalkId()
    recorder.pause()
  }

  /** Jette le vocal réécouté. */
  function discardReview() {
    preview.pause()
    replaceReview(null)
    takeExtendTarget()
  }

  /** Envoie le vocal réécouté (en complétant le précédent, si c'était la suite). */
  async function sendReview() {
    if (!review) return
    preview.pause()
    const { recording } = review
    const extending = takeExtendTarget()
    replaceReview(null)
    await send(recording, createId(), extending)
  }

  const pushToTalk = usePushToTalk({
    onStart: () => {
      setMode("hold")
      setProblem(null)
      setNotice(null)
      // Juste après un vocal : celui-ci en sera la suite (la fenêtre est consommée).
      const target = isStillExtendable(lastVoice) ? lastVoice : null
      extendTargetRef.current = target
      setIsExtending(target !== null)
      setLastVoice(null)
      // Le vocal reçoit son id dès maintenant : c'est aussi celui du direct.
      const id = createId()
      talkIdRef.current = id
      // Une suite rejoint un vocal déjà envoyé : elle ne part pas en direct.
      if (canGoLive && !target) talkieSession.begin(id)
      void recorder.start()
    },
    onLock: () => setMode("locked"),
    onRelease: () => void finish(),
    onCancel: cancel,
    onCancelArmedChange: setIsCancelArmed,
  })

  // Échap annule l'enregistrement en cours, ou jette le vocal en réécoute.
  const onEscape = useEffectEvent(() => {
    if (isActive) cancel()
    else if (review) discardReview()
  })
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onEscape()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  // Talkie-walkie : vous parlez en direct, quelqu'un vous parle, ou quelqu'un est là pour vous entendre.
  const outgoing = talkie.outgoing
  const isLive = isActive && outgoing?.status === "live"
  const isHearingLive = talkie.incoming !== null && !talkie.isMuted && !talkie.isSuppressed
  const canTalkLive =
    talkie.audience.length > 0 && !talkie.isSuppressed && !disabled && canGoLive

  // Les ondes du bouton suivent la voix du moment : la vôtre, celle du direct reçu, ou celle du vocal lu.
  const isSpeaking = playback.nowPlaying?.isPlaying ?? false
  const tone: VoiceHaloTone = isCancelArmed
    ? "muted"
    : isActive || isSending
      ? "recording"
      : "voice"
  const getLevel = isActive
    ? isPaused
      ? undefined // En pause, l'orbe se fige : le micro est muet.
      : microphoneLevel
    : isHearingLive
      ? talkieSession.getIncomingLevel
      : isSpeaking
        ? playback.getLevel
        : undefined
  /** Occupé : le vocal part, ou la suite d'une reprise le rejoint. Rien d'autre à faire. */
  const isBusy = isSending || isJoining
  /** La suite d'un vocal réécouté s'enregistre : il attend, de côté. */
  const isContinuing = isActive && review !== null
  const isReviewing = review !== null && !isActive && !isBusy
  const icon: MicIcon = isBusy
    ? "sending"
    : isReviewing
      ? preview.isPlaying
        ? "pause"
        : "play"
      : isCancelArmed
        ? "cancel"
        : isActive && !isHolding
          ? alwaysReview
            ? "review"
            : "send"
          : "mic"

  const caption = isJoining
    ? "Ajout de la suite…"
    : isReviewing
    ? preview.isPlaying
      ? "Touchez pour mettre en pause"
      : "Touchez pour réécouter"
    : getCaption({
        isSending,
        isStarting: recorder.status === "starting",
        isPaused,
        isHolding,
        isActive,
        isCancelArmed,
        isLive,
        outgoing,
        canTalkLive,
        isViewOnce,
        isScheduled,
        isImportant,
        isTogether,
        alwaysReview,
        isExtending,
        isContinuing,
        canExtend: lastVoice !== null,
        notice,
        isSimple,
      })

  const view = isBusy
    ? "sending"
    : isReviewing
      ? "review"
      : isHolding
        ? "hold"
        : isActive
          ? "locked"
          : "idle"
  // En mains libres : un casque pour s'arrêter et se réécouter avant d'envoyer
  // (inutile si l'orbe y mène déjà ; absent du mode simplifié).
  const canReview = view === "locked" && hasRecording && !alwaysReview && !isSimple
  // En réécoute : « Reprendre » ajoute la suite au même vocal, tant qu'il reste du temps
  // (absent du mode simplifié, où chaque côté garde un seul bouton).
  const canResume =
    review !== null &&
    isReviewing &&
    !isSimple &&
    canContinue(review.recording, MAX_VOICE_DURATION_MS, MIN_VOICE_DURATION_MS)
  const visibleProblem = recorder.error
    ? ({ kind: "restart", message: recorder.error } as const)
    : problem

  return (
    <ReducedMotionConfig>
      <div className="relative z-10">
        {review && <audio src={review.url} {...preview.audioProps} />}
        <AnimatePresence initial={false}>
          {isReviewing && (
            <VoiceReviewCard
              levels={review.recording.waveform}
              progressRef={preview.progressRef}
              currentMs={preview.currentMs}
              durationMs={preview.durationMs}
              isPlaying={preview.isPlaying}
              canResume={canResume}
              wasKept={review.wasKept}
              onSeek={preview.seek}
            />
          )}
        </AnimatePresence>
        <AnimatePresence initial={false}>
          {visibleProblem && (
            <DockProblem
              message={visibleProblem.message}
              onClose={() => {
                setProblem(null)
                recorder.clearError()
              }}
              onRetry={() => {
                if (visibleProblem.kind === "resend") void send(visibleProblem.recording, visibleProblem.id)
                else {
                  setProblem(null)
                  recorder.clearError()
                }
              }}
              retryLabel={visibleProblem.kind === "resend" ? "Renvoyer" : "Compris"}
            />
          )}
        </AnimatePresence>

        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <DockSide side="left" view={view}>
            {view === "idle" && (
              <div className="flex items-center gap-0.5">
                {leading}
                <VoiceOptions isLocked={lastVoice !== null}>{leadingOptions}</VoiceOptions>
              </div>
            )}
            {/* Mode simplifié : le chronomètre est sur l'orbe. */}
            {view === "hold" && !isSimple && <RecordingTimer elapsedMs={recorder.elapsedMs} isLive={isLive} />}
            {(view === "locked" || view === "sending" || view === "review") && (
              <div className="flex items-center gap-1">
                <AnimateIcon animateOnHover animateOnTap asChild>
                  <DockAction
                    isSimple={isSimple}
                    label={
                      view === "review"
                        ? "Supprimer le vocal enregistré"
                        : isContinuing
                          ? "Annuler la suite et revenir à la réécoute"
                          : "Annuler le message vocal"
                    }
                    text={view === "review" ? "Supprimer" : "Annuler"}
                    variant="ghost"
                    disabled={isBusy}
                    onClick={view === "review" ? discardReview : cancel}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Delete02 size={18} />
                  </DockAction>
                </AnimateIcon>
                {view === "locked" &&
                  !isSimple &&
                  (hasRecording ? (
                    <PausableTimer
                      elapsedMs={recorder.elapsedMs}
                      isLive={isLive}
                      isPaused={isPaused}
                      onToggle={togglePause}
                    />
                  ) : (
                    <RecordingTimer elapsedMs={recorder.elapsedMs} isLive={isLive} />
                  ))}
              </div>
            )}
          </DockSide>

          <MicButton
            size={isSimple ? SIMPLE_MIC_SIZE : MIC_SIZE}
            // Mode simplifié : le temps écoulé, lisible sur l'orbe même, tant que le micro est ouvert.
            elapsedMs={isSimple && isActive ? recorder.elapsedMs : null}
            tone={tone}
            icon={icon}
            getLevel={getLevel}
            isBreathing={view === "idle" && !isSpeaking && !isHearingLive}
            hasAudience={view === "idle" && canTalkLive && !lastVoice}
            extendUntil={view === "idle" ? (lastVoice ? lastVoice.sentAt + EXTEND_WINDOW_MS : null) : null}
            isViewOnce={isViewOnce}
            isScheduled={isScheduled}
            isImportant={isImportant}
            isTogether={isTogether}
            isHolding={isHolding}
            lockProgress={pushToTalk.lockProgress}
            isCancelArmed={isCancelArmed}
            caption={caption}
            disabled={disabled || isBusy}
            // Au repos : le geste « maintenir pour parler ». En mains libres : toucher envoie.
            // En réécoute : l'orbe lit le vocal (ou le met en pause).
            buttonProps={
              isReviewing
                ? {
                    onClick: preview.toggle,
                    "aria-label": preview.isPlaying ? "Mettre en pause la réécoute" : "Réécouter le vocal enregistré",
                  }
                : isActive
                ? alwaysReview
                  ? { onClick: () => void stopForReview(), "aria-label": "Arrêter et réécouter le vocal" }
                  : { onClick: () => void finish(), "aria-label": "Envoyer le message vocal" }
                : {
                    ...pushToTalk.buttonProps,
                    "aria-label": isSimple
                      ? canTalkLive
                        ? `Parler en direct — ${formatPresent(talkie.audience)}`
                        : "Parler"
                      : canTalkLive
                        ? `Maintenir pour parler en direct — ${formatPresent(talkie.audience)} (appui simple : mains libres)`
                        : "Maintenir pour parler (appui simple : mains libres)",
                  }
            }
          />

          <DockSide side="right" view={view}>
            {view === "idle" && (
              <div className="flex items-center gap-0.5">
                <VoiceOptions isLocked={lastVoice !== null}>{trailingOptions}</VoiceOptions>
                {onOpenKeyboard && (
                  <DockAction
                    isSimple={isSimple}
                    label="Écrire un message"
                    text="Écrire"
                    variant="ghost"
                    disabled={disabled}
                    onClick={onOpenKeyboard}
                    className="text-muted-foreground"
                  >
                    <HugeiconsIcon icon={KeyboardIcon} size={18} strokeWidth={2} />
                  </DockAction>
                )}
              </div>
            )}
            {view === "hold" && <CancelHint isArmed={isCancelArmed} />}
            {(view === "locked" || view === "sending" || view === "review") && (
              <div className="flex items-center gap-1">
                <AnimatePresence initial={false}>
                  {canReview && <ReviewListenButton key="listen" onClick={() => void stopForReview()} />}
                  {canResume && <ResumeButton key="resume" onClick={resumeReview} />}
                </AnimatePresence>
                <DockAction
                  isSimple={isSimple}
                  label={isSending ? "Envoi du message vocal…" : "Envoyer le message vocal"}
                  text="Envoyer"
                  disabled={view === "review" ? false : !hasRecording}
                  onClick={() => void (view === "review" ? sendReview() : finish())}
                >
                  {isSending ? <Spinner size={18} /> : <ArrowUp02 size={18} />}
                </DockAction>
              </div>
            )}
          </DockSide>
        </div>
      </div>
    </ReducedMotionConfig>
  )
}

interface CaptionState {
  isSending: boolean
  isStarting: boolean
  /** En mains libres, l'enregistrement est suspendu le temps de chercher ses mots. */
  isPaused: boolean
  isHolding: boolean
  isActive: boolean
  isCancelArmed: boolean
  isLive: boolean
  outgoing: OutgoingTalk | null
  /** Quelqu'un a la conversation ouverte : il vous entendrait en direct. */
  canTalkLive: boolean
  isViewOnce: boolean
  isScheduled: boolean
  isImportant: boolean
  /** Le vocal partira scellé, à écouter ensemble. */
  isTogether: boolean
  /** En mains libres, toucher l'orbe mène à la réécoute. */
  alwaysReview: boolean
  /** L'enregistrement en cours est la suite du dernier vocal. */
  isExtending: boolean
  /** L'enregistrement en cours est la suite du vocal réécouté (« Reprendre »). */
  isContinuing: boolean
  /** Le dernier vocal vient de partir : maintenir l'orbe le complète. */
  canExtend: boolean
  /** Un mot bref sur ce qui vient de se passer (« Ajouté à votre vocal »). */
  notice: string | null
  /** Mode simplifié : le geste qui marche à coup sûr, toucher, plutôt que maintenir. */
  isSimple: boolean
}

/** La consigne sous le bouton micro : ce que fait le geste, et qui vous entend. */
function getCaption(state: CaptionState) {
  const { isSending, isStarting, isHolding, isActive, isCancelArmed, isLive, outgoing } = state

  if (isSending) return "Envoi…"
  if (isStarting) return "Ouverture du micro…"
  if (state.isPaused) {
    if (state.alwaysReview) return "En pause · reprenez ou réécoutez"
    return state.isScheduled ? "En pause · reprenez ou programmez" : "En pause · reprenez ou envoyez"
  }
  if (isHolding && isCancelArmed) return "Relâchez pour annuler"
  if (isLive && outgoing) {
    // Certains sont en heures calmes : ils recevront le vocal, à écouter plus tard.
    const quiet = outgoing.deferred.length > 0 ? ` · ${formatQuiet(outgoing.deferred)}` : ""
    return `En direct · ${formatHearers(outgoing.listeners)}${quiet}`
  }
  if (isActive && outgoing?.status === "quiet" && outgoing.deferred.length > 0) {
    // Heures calmes de tous : le talkie bascule en vocal différé.
    const waits = outgoing.deferred.length > 1 ? "les attendra" : "l'attendra"
    return `${formatQuiet(outgoing.deferred)} · votre vocal ${waits}`
  }
  if (isActive && outgoing?.status === "busy" && outgoing.speaker) {
    return `${outgoing.speaker.name} parle · votre vocal suivra`
  }
  if (isHolding && state.isExtending) return "Relâchez pour compléter votre vocal"
  if (isActive && state.isExtending) {
    return state.alwaysReview ? "Suite du vocal · touchez pour réécouter" : "Suite du vocal · touchez pour l'ajouter"
  }
  if (isActive && state.isContinuing) {
    return state.alwaysReview ? "Suite du vocal · touchez pour réécouter" : "Suite du vocal · écoutez ou envoyez"
  }
  if (isHolding && state.isScheduled) return "Relâchez pour programmer"
  if (isHolding && state.isTogether) return "Relâchez : il attendra votre signal"
  if (isHolding) return state.isViewOnce ? "Relâchez pour envoyer · écoute unique" : "Relâchez pour envoyer"
  if (isActive && state.isSimple) {
    if (state.alwaysReview) return "Touchez pour vous réécouter"
    return state.isScheduled ? "Touchez pour programmer" : "Touchez pour envoyer"
  }
  if (isActive && state.alwaysReview) {
    return state.isViewOnce ? "Écoute unique · touchez pour réécouter" : "Verrouillé · touchez pour réécouter"
  }
  if (isActive && state.isScheduled) return "Verrouillé · écoutez ou programmez"
  if (isActive) {
    return state.isViewOnce ? "Écoute unique · écoutez ou envoyez" : "Verrouillé · écoutez ou envoyez"
  }
  if (state.notice) return state.notice
  if (state.isSimple) {
    if (state.isScheduled) return "Envoi programmé · touchez pour parler"
    return state.canTalkLive ? "Touchez pour parler en direct" : "Touchez pour parler"
  }
  if (state.canExtend) return "Maintenir pour compléter le vocal"
  if (state.isScheduled) return "Envoi programmé · maintenir pour enregistrer"
  if (state.isViewOnce) return "Écoute unique · maintenir pour parler"
  if (state.isTogether) return "À écouter ensemble · maintenir pour parler"
  if (state.isImportant) return "Important · maintenir pour parler"
  return state.canTalkLive ? "Maintenir pour parler en direct" : "Maintenir pour parler"
}

interface MicButtonProps {
  /** Diamètre de l'orbe (px) ; ses icônes suivent, en proportion. */
  size: number
  /** Temps écoulé à afficher sur l'orbe, sous son icône (mode simplifié) ; `null` : rien. */
  elapsedMs: number | null
  tone: VoiceHaloTone
  icon: MicIcon
  getLevel?: () => number
  isBreathing: boolean
  /** Quelqu'un est là pour vous entendre en direct : un point « présent » sur l'orbe. */
  hasAudience: boolean
  /** Le dernier vocal se complète encore jusqu'à cet instant (ms) : un « + » sur l'orbe, dont l'anneau se vide. */
  extendUntil: number | null
  /** Le vocal sera à écoute unique : son symbole sur l'orbe. */
  isViewOnce: boolean
  /** Le vocal est programmé pour plus tard : une horloge sur l'orbe. */
  isScheduled: boolean
  /** Le vocal sera marqué important : un « ! » sur l'orbe. */
  isImportant: boolean
  /** Le vocal partira scellé, à écouter ensemble : l'icône duo sur l'orbe. */
  isTogether: boolean
  isHolding: boolean
  /** Avancée du glissement vers le haut (0 à 1), qui verrouille l'enregistrement. */
  lockProgress: MotionValue<number>
  isCancelArmed: boolean
  caption: string
  disabled?: boolean
  buttonProps: React.ComponentProps<"button">
}

/**
 * Le bouton micro, flottant au-dessus de la barre : un disque « voix » et ses
 * ondes, une icône qui dit ce que fait l'appui, et la consigne du geste dessous.
 */
function MicButton({
  size,
  elapsedMs,
  tone,
  icon,
  getLevel,
  isBreathing,
  hasAudience,
  extendUntil,
  isViewOnce,
  isScheduled,
  isImportant,
  isTogether,
  isHolding,
  lockProgress,
  isCancelArmed,
  caption,
  disabled,
  buttonProps,
}: MicButtonProps) {
  const pop = useTempoTransition(spring.pop)
  const swap = useTempoTransition(transition.swap)
  const morph = useTempoTransition(spring.morph)
  /** Taille d'une icône dessinée pour l'orbe standard, ramenée à celui-ci. */
  const glyph = (px: number) => Math.round((px * size) / MIC_SIZE)

  return (
    // L'orbe déborde au-dessus du dock d'un peu plus de la moitié de sa hauteur.
    <div className="relative flex flex-col items-center gap-2" style={{ marginTop: -Math.round(size * 0.53) }}>
      {/* Pendant l'appui : glisser vers le haut verrouille, on peut alors lâcher. */}
      <AnimatePresence>
        {isHolding && <LockRail key="lock-rail" progress={lockProgress} />}
      </AnimatePresence>

      {/* Même `layoutId` que le bouton d'envoi du mode texte : l'orbe s'y rétracte, et en renaît. */}
      <motion.div layoutId={COMPOSER_LAYOUT_IDS.primary} transition={morph} className="rounded-full">
        {/* Sous le doigt, le bouton grossit ; prêt à annuler, il se fait plus petit. */}
        <motion.div
          animate={{ scale: isCancelArmed ? 0.9 : isHolding ? 1.14 : 1 }}
          transition={pop}
          className="relative"
        >
          <AnimateIcon animateOnHover="wiggle" asChild>
            <button
              type="button"
              disabled={disabled}
              {...buttonProps}
              className="block touch-none rounded-full outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
            >
              <VoiceHalo size={size} tone={tone} getLevel={getLevel} isBreathing={isBreathing}>
                <span className="flex flex-col items-center gap-0.5">
                  <span className="relative inline-flex">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={icon}
                        className="inline-flex"
                        initial={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
                        animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
                        exit={{ opacity: 0, scale: scale.icon, filter: blur.icon, transition: swap }}
                      >
                        {icon === "mic" && <Mic size={glyph(30)} />}
                        {icon === "cancel" && <Delete02 size={glyph(26)} />}
                        {icon === "send" && <ArrowUp02 size={glyph(28)} />}
                        {icon === "review" && <HugeiconsIcon icon={HeadphonesIcon} size={glyph(28)} strokeWidth={2} />}
                        {icon === "sending" && <Spinner size={glyph(26)} />}
                        {icon === "play" && <Play size={glyph(28)} fill="currentColor" className="translate-x-0.5" />}
                        {icon === "pause" && <Pause size={glyph(28)} fill="currentColor" />}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                  {elapsedMs !== null && (
                    <time className="text-sm leading-none font-semibold tabular-nums">{formatDuration(elapsedMs)}</time>
                  )}
                </span>
              </VoiceHalo>
            </button>
          </AnimateIcon>

          {/* Sur le bord de l'orbe, en haut à droite ; ils suivent l'orbe quand il grossit. */}
          <AnimatePresence>
            {extendUntil !== null && (
              // Le dernier vocal se complète encore : un « + », dont l'anneau se vide.
              <OrbBadge key="extend" className="size-6 bg-background text-voice">
                <ExtendCountdown until={extendUntil} />
              </OrbBadge>
            )}
            {hasAudience && (
              // Quelqu'un est là : maintenir, c'est lui parler en direct.
              <OrbBadge key="audience" className="size-4 bg-background">
                <span className="relative inline-flex size-2.5">
                  <span className="absolute inset-0 rounded-full bg-emerald-500 motion-safe:animate-voice-breathe" />
                  <span className="relative size-full rounded-full bg-emerald-500" />
                </span>
              </OrbBadge>
            )}
            {isViewOnce && (
              // Le vocal partira en écoute unique.
              <OrbBadge key="view-once" isSpinning className="size-6 bg-background text-read">
                <ViewOnceIcon size={16} />
              </OrbBadge>
            )}
            {isScheduled && !isViewOnce && (
              // Le vocal partira à l'heure choisie.
              <OrbBadge key="scheduled" className="size-6 bg-background text-voice">
                <HugeiconsIcon icon={Clock01Icon} size={15} strokeWidth={2.2} aria-hidden />
              </OrbBadge>
            )}
            {isTogether && !isViewOnce && !isScheduled && (
              // Le vocal attendra votre signal pour être écouté par tous à la fois.
              <OrbBadge key="together" className="size-6 bg-background text-voice">
                <TogetherIcon size={14} />
              </OrbBadge>
            )}
            {isImportant && !isViewOnce && !isScheduled && !isTogether && (
              // Le vocal partira marqué important.
              <OrbBadge key="important" className="size-6 bg-priority text-priority-foreground">
                <ImportantMark size={13} />
              </OrbBadge>
            )}
          </AnimatePresence>
        </motion.div>

      </motion.div>

      {/*
        La consigne déborde de l'orbe sans élargir sa colonne : sinon, invisible, la
        colonne recouvrirait les boutons voisins (le chronomètre ⏸ / ▶) et volerait leurs clics.
      */}
      <span className="pointer-events-none relative h-4 w-full simple:h-6">
        <span className="absolute inset-y-0 left-1/2 grid -translate-x-1/2 place-items-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={caption}
              role="status"
              initial={{ opacity: 0, filter: blur.icon }}
              animate={{ opacity: 1, filter: "blur(0px)", transition: swap }}
              exit={{ opacity: 0, filter: blur.icon, transition: swap }}
              className={cn(
                "text-[11px] font-medium whitespace-nowrap simple:text-sm simple:font-semibold",
                isCancelArmed ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {caption}
            </motion.span>
          </AnimatePresence>
        </span>
      </span>
    </div>
  )
}

/**
 * « + » entouré d'un anneau qui se vide jusqu'à `until` : le temps qu'il
 * reste pour compléter son dernier vocal. Animé une fois, sans re-rendu.
 */
function ExtendCountdown({ until }: { until: number }) {
  // Calé une fois pour toutes, au montage : l'anneau se vide ensuite tout seul.
  const [remaining] = useState(() => Math.max(0, until - Date.now()))

  return (
    <span className="relative grid size-full place-items-center">
      <svg viewBox="0 0 24 24" className="absolute inset-0 size-full -rotate-90">
        <motion.circle
          cx="12"
          cy="12"
          r="10.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: remaining / EXTEND_WINDOW_MS }}
          animate={{ pathLength: 0 }}
          transition={{ duration: remaining / 1000, ease: "linear" }}
        />
      </svg>
      <HugeiconsIcon icon={Add01Icon} size={12} strokeWidth={2.8} aria-hidden />
    </span>
  )
}

/** Point du bord de l'orbe à 45°, en haut à droite (en % de son diamètre). */
const ORB_EDGE_45 = { left: "85.36%", top: "14.64%" }

/**
 * Pastille posée sur le bord de l'orbe : centrée sur son cercle, détachée
 * par un liseré du fond. Elle apparaît d'un léger rebond.
 */
function OrbBadge({
  isSpinning = false,
  className,
  children,
}: {
  /** Entre en faisant un quart de tour (le cercle de la vue unique). */
  isSpinning?: boolean
  className?: string
  children: React.ReactNode
}) {
  const pop = useTempoTransition(spring.pop)
  const swap = useTempoTransition(transition.swap)

  return (
    <motion.span
      aria-hidden
      initial={{ opacity: 0, scale: scale.icon, rotate: isSpinning ? -90 : 0 }}
      animate={{ opacity: 1, scale: 1, rotate: 0, transition: pop }}
      exit={{ opacity: 0, scale: scale.icon, transition: swap }}
      // Centrée sur le point du cercle : le décalage passe par Motion (qui gère la transformation).
      style={{ ...ORB_EDGE_45, x: "-50%", y: "-50%" }}
      className={cn(
        "pointer-events-none absolute grid place-items-center rounded-full shadow-md ring-2 ring-background",
        className
      )}
    >
      {children}
    </motion.span>
  )
}

/**
 * Rail de verrouillage au-dessus du bouton : il se remplit en suivant le doigt
 * (sans rendu React), et son cadenas se ferme en fin de course.
 */
function LockRail({ progress }: { progress: MotionValue<number> }) {
  const pop = useTempoTransition(spring.pop)
  const fade = useTempoTransition(transition.fade)
  const closedOpacity = useTransform(progress, [0.7, 1], [0, 1])

  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, y: 8, scale: scale.action }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: pop }}
      exit={{ opacity: 0, y: 8, transition: fade }}
      className="pointer-events-none absolute bottom-full left-1/2 mb-6 -translate-x-1/2"
    >
      <div className="relative flex h-24 w-11 flex-col items-center justify-between overflow-hidden rounded-full border bg-background/95 py-3 shadow-lg backdrop-blur">
        <motion.span
          className="absolute inset-0 origin-bottom bg-voice/20"
          style={{ scaleY: progress }}
        />
        <span className="relative grid text-muted-foreground">
          <HugeiconsIcon icon={SquareUnlock02Icon} size={18} strokeWidth={2} />
          <motion.span className="absolute inset-0 text-voice" style={{ opacity: closedOpacity }}>
            <HugeiconsIcon icon={SquareLock02Icon} size={18} strokeWidth={2} />
          </motion.span>
        </span>
        <HugeiconsIcon
          icon={ArrowUp01Icon}
          size={16}
          strokeWidth={2}
          className="relative text-muted-foreground motion-safe:animate-nudge-up"
        />
      </div>
    </motion.div>
  )
}

/**
 * Les options du prochain vocal (vue unique, écoute ensemble, important,
 * heure d'envoi). Juste après un envoi, maintenir l'orbe complète ce vocal :
 * aucune option ne s'y appliquerait, elles attendent donc la fin de la
 * fenêtre. Un `fieldset` désactivé les verrouille toutes d'un coup — clic,
 * clavier et lecteur d'écran — sans que chacune ait à le savoir.
 */
function VoiceOptions({ isLocked, children }: { isLocked: boolean; children: React.ReactNode }) {
  if (!children) return null
  return (
    <fieldset
      disabled={isLocked}
      aria-label="Options du prochain vocal"
      // Survol d'un bouton verrouillé : la raison, en bulle.
      title={isLocked ? "Disponible dans quelques secondes : l'orbe complète votre vocal" : undefined}
      className="flex min-w-0 items-center gap-0.5"
    >
      {children}
    </fieldset>
  )
}

/** Un côté du dock : son contenu change sur place avec l'état (fondu et léger flou). */
function DockSide({
  side,
  view,
  children,
}: {
  side: "left" | "right"
  view: string
  children: React.ReactNode
}) {
  const swap = useTempoTransition(transition.swap)

  return (
    // Le fond des côtés s'arrête au-dessus de la consigne de l'orbe, qui déborde sous eux.
    <div
      className={cn(
        "flex min-h-10 min-w-0 items-center pb-6 simple:pb-8",
        side === "left" ? "justify-self-start" : "justify-self-end"
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={view}
          initial={{ opacity: 0, filter: blur.icon }}
          animate={{ opacity: 1, filter: "blur(0px)", transition: swap }}
          exit={{ opacity: 0, filter: blur.icon, transition: swap }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

type DockActionProps = React.ComponentProps<typeof Button> & {
  isSimple: boolean
  /** Nom complet, pour les lecteurs d'écran (il contient `text`). */
  label: string
  /** Nom court, écrit sous l'icône en mode simplifié. */
  text: string
}

/**
 * Bouton d'un côté du dock. En mode standard, une icône seule ; en mode
 * simplifié, une tuile bordée, plus grande, avec son nom écrit dessous :
 * on voit que c'est un bouton, et ce qu'il fait, sans avoir à deviner.
 */
function DockAction({ isSimple, label, text, variant = "default", className, children, ...props }: DockActionProps) {
  if (!isSimple) {
    return (
      <Button type="button" variant={variant} size="icon" aria-label={label} className={cn("size-10", className)} {...props}>
        {children}
      </Button>
    )
  }

  return (
    <Button
      type="button"
      // Un bouton « fantôme » ne se voit pas comme un bouton : il prend un contour.
      variant={variant === "ghost" ? "outline" : variant}
      aria-label={label}
      className={cn("h-auto min-w-18 flex-col gap-1 rounded-2xl px-3 py-2 text-sm [&_svg]:size-6", className)}
      {...props}
    >
      {children}
      <span aria-hidden>{text}</span>
    </Button>
  )
}

/**
 * Casque de réécoute : arrête l'enregistrement pour s'écouter avant d'envoyer.
 * Apparaît dès que le micro tourne en mains libres.
 */
function ReviewListenButton({ onClick }: { onClick: () => void }) {
  const pop = useTempoTransition(spring.pop)

  return (
    <motion.div
      initial={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: pop }}
      exit={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
    >
      <Button
        type="button"
        variant="ghost"
        aria-label="Réécouter avant d'envoyer"
        title="Réécouter avant d'envoyer"
        onClick={onClick}
        className="h-10 gap-1.5 rounded-full px-2.5 text-voice hover:bg-voice/10 hover:text-voice sm:pr-3"
      >
        <HugeiconsIcon icon={HeadphonesIcon} size={18} strokeWidth={2} aria-hidden />
        <span className="hidden text-xs font-medium sm:inline">Écouter</span>
      </Button>
    </motion.div>
  )
}

/**
 * « Reprendre », en réécoute : la suite s'ajoute au même vocal, au lieu de
 * tout recommencer. Le pendant du casque, à la même place.
 */
function ResumeButton({ onClick }: { onClick: () => void }) {
  const pop = useTempoTransition(spring.pop)

  return (
    <motion.div
      initial={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: pop }}
      exit={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
    >
      <AnimateIcon animateOnHover animateOnTap asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label="Reprendre : ajouter la suite à ce vocal"
          title="Reprendre : ajouter la suite à ce vocal"
          onClick={onClick}
          className="h-10 gap-1.5 rounded-full px-2.5 text-voice hover:bg-voice/10 hover:text-voice sm:pr-3"
        >
          <Mic size={18} aria-hidden />
          <span className="hidden text-xs font-medium sm:inline">Reprendre</span>
        </Button>
      </AnimateIcon>
    </motion.div>
  )
}

/**
 * Le chronomètre des mains libres, qui sert aussi de bouton pause : ⏸ pour
 * chercher ses mots, ▶ pour reprendre le même vocal. Une large cible, à
 * l'écart de la corbeille comme de l'orbe (qui envoie).
 */
function PausableTimer({
  elapsedMs,
  isLive,
  isPaused,
  onToggle,
}: {
  elapsedMs: number
  isLive: boolean
  isPaused: boolean
  onToggle: () => void
}) {
  const swap = useTempoTransition(transition.swap)
  const label = isPaused ? "Reprendre l'enregistrement" : "Mettre l'enregistrement en pause"

  return (
    <AnimateIcon animateOnHover animateOnTap asChild>
      <Button
        type="button"
        variant="ghost"
        aria-label={label}
        title={label}
        onClick={onToggle}
        // Une pastille, même pendant l'enregistrement : on voit que le chronomètre se touche.
        className={cn(
          "h-10 gap-1 rounded-full pr-3 pl-1.5",
          isPaused ? "bg-muted hover:bg-muted" : "bg-muted/50 hover:bg-muted"
        )}
      >
        <RecordingTimer elapsedMs={elapsedMs} isLive={isLive} isPaused={isPaused} />
        <span className="relative inline-flex">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={isPaused ? "resume" : "pause"}
              className="inline-flex"
              initial={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
              exit={{ opacity: 0, scale: scale.icon, filter: blur.icon, transition: swap }}
            >
              {isPaused ? (
                <Play size={16} fill="currentColor" className="translate-x-px text-voice" />
              ) : (
                <Pause size={16} fill="currentColor" className="text-muted-foreground" />
              )}
            </motion.span>
          </AnimatePresence>
        </span>
      </Button>
    </AnimateIcon>
  )
}

/**
 * Chronomètre de l'enregistrement ; en direct, la mention « Direct » s'y
 * ajoute. En pause, le voyant s'éteint et le temps, figé, clignote doucement.
 */
function RecordingTimer({
  elapsedMs,
  isLive,
  isPaused = false,
}: {
  elapsedMs: number
  isLive: boolean
  isPaused?: boolean
}) {
  const swap = useTempoTransition(transition.swap)

  return (
    <span className="flex items-center gap-2 px-1">
      <span
        aria-hidden
        className={cn(
          "size-2.5 shrink-0 rounded-full transition-colors",
          isPaused ? "bg-muted-foreground/50" : "bg-destructive motion-safe:animate-pulse"
        )}
      />
      <time
        className={cn(
          "text-sm font-medium tabular-nums transition-colors",
          isPaused && "text-muted-foreground motion-safe:animate-pulse"
        )}
      >
        {formatDuration(elapsedMs)}
      </time>
      <AnimatePresence initial={false}>
        {isLive && (
          <motion.span
            key="live"
            initial={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
            exit={{ opacity: 0, scale: scale.icon, filter: blur.icon, transition: swap }}
            className="rounded-full bg-destructive px-1.5 py-0.5 text-[10px] leading-none font-semibold tracking-wide text-white uppercase"
          >
            Direct
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

function CancelHint({ isArmed }: { isArmed: boolean }) {
  return (
    <p
      aria-hidden
      className={cn(
        "flex items-center gap-0.5 px-1 text-xs font-medium whitespace-nowrap transition-colors",
        isArmed ? "text-destructive" : "text-muted-foreground"
      )}
    >
      <HugeiconsIcon
        icon={ArrowLeft01Icon}
        size={14}
        strokeWidth={2}
        className={cn(!isArmed && "motion-safe:animate-nudge-left")}
      />
      Annuler
    </p>
  )
}

interface DockProblemProps {
  message: string
  retryLabel: string
  onClose: () => void
  onRetry: () => void
}

/** Un souci (micro refusé, vocal trop court, envoi raté) au-dessus du dock, avec la solution. */
function DockProblem({ message, retryLabel, onClose, onRetry }: DockProblemProps) {
  const unfold = useTempoTransition(transition.disclosure)

  return (
    <motion.div
      key="problem"
      initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
      animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
      exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
      transition={unfold}
      className="overflow-hidden"
    >
      <div
        role="alert"
        className="mb-16 flex items-center gap-2 rounded-2xl bg-destructive/10 py-1.5 pr-1.5 pl-3"
      >
        <p className="min-w-0 flex-1 text-sm text-destructive">{message}</p>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Fermer
        </Button>
        <Button type="button" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      </div>
    </motion.div>
  )
}
