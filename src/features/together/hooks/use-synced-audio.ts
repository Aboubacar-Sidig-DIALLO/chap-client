"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import { createAudioMeter, elementSource, type AudioMeter } from "@/components/voice-audio"
import { ensureKnownDuration } from "@/features/chat/lib/audio-duration"
import { closeAudioContext } from "@/lib/audio-context"
import { DRIFT_CHECK_MS, DRIFT_RATE_NUDGE, DRIFT_SEEK_MS, DRIFT_TOLERANCE_MS } from "../lib/config"

/**
 * - `countdown` : avant le premier son (3, 2, 1) ;
 * - `loading` : l'heure est passée, mais le fichier n'est pas encore prêt ;
 * - `playing` : on entend le vocal, calé sur les autres ;
 * - `paused` : pause partagée — l'horloge est figée pour tous ;
 * - `blocked` : le navigateur attend un geste avant de jouer du son ;
 * - `finished` : le vocal est allé au bout.
 */
export type SyncedStatus = "countdown" | "loading" | "playing" | "paused" | "blocked" | "finished"

interface UseSyncedAudioOptions {
  url: string
  /** Instant du premier son, en heure de l'appareil (ms). */
  startsAt: number
  durationMs: number
  /**
   * Écart figé `now - startsAt` pendant une pause (heure serveur, indépendant
   * de l'appareil) ; `null` : lecture en cours.
   */
  pausedElapsedMs: number | null
  /** Faux : on a quitté l'écoute (ou on est en appel) — rien ne joue. */
  isActive: boolean
}

/**
 * Lit un vocal calé sur une horloge commune : il démarre à `startsAt`,
 * rejoint le bon endroit si l'on arrive en retard (ou si le fichier tarde),
 * et rattrape tout écart en cours de route — en douceur (vitesse ±5 %,
 * inaudible sur une voix), ou d'un saut s'il est trop grand.
 *
 * En pause, l'écart figé par le serveur remplace l'horloge : le son s'arrête
 * au même endroit chez tous.
 */
export function useSyncedAudio({
  url,
  startsAt,
  durationMs,
  pausedElapsedMs,
  isActive,
}: UseSyncedAudioOptions) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<SyncedStatus>("countdown")
  const [countdown, setCountdown] = useState<number | null>(null)
  /** Position affichée, à la seconde près (ms). */
  const [positionMs, setPositionMs] = useState(0)
  /** Fichier prêt à être parcouru (durée connue, même pour un webm). */
  const isReadyRef = useRef(false)
  const isBlockedRef = useRef(false)
  const isPlayPendingRef = useRef(false)
  const lastDriftCheckRef = useRef(0)
  /** Ce qu'on a réellement entendu (ms), pour l'accusé « écouté ». */
  const heardMsRef = useRef(0)
  const lastTimeRef = useRef<number | null>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const meterRef = useRef<AudioMeter | null>(null)

  /** Où devrait en être le vocal, à cet instant (ms) — figé si pause. */
  const expectedMs = () => pausedElapsedMs ?? Date.now() - startsAt

  /**
   * Le volume du vocal pour l'orbe. Branché seulement si le contexte audio
   * démarre : un contexte suspendu rendrait la lecture muette.
   */
  async function connectMeter(audio: HTMLAudioElement) {
    if (meterRef.current) return
    contextRef.current ??= new AudioContext()
    const context = contextRef.current
    if (context.state === "suspended") await context.resume().catch(() => undefined)
    if (context.state !== "running" || meterRef.current) return
    meterRef.current = createAudioMeter(context, elementSource(audio, context).node)
  }

  /** Joue à partir du bon endroit ; refusé faute de geste : on attend un appui. */
  function playFrom(audio: HTMLAudioElement, atMs: number) {
    if (isPlayPendingRef.current) return
    audio.currentTime = atMs / 1000
    audio.playbackRate = 1
    lastTimeRef.current = null
    isPlayPendingRef.current = true
    audio
      .play()
      .then(() => void connectMeter(audio))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "NotAllowedError") {
          isBlockedRef.current = true
          setStatus("blocked")
        }
      })
      .finally(() => {
        isPlayPendingRef.current = false
      })
  }

  /** Rattrape l'écart avec les autres : en douceur s'il est petit, d'un saut sinon. */
  function correctDrift(audio: HTMLAudioElement, elapsedMs: number) {
    const now = performance.now()
    if (now - lastDriftCheckRef.current < DRIFT_CHECK_MS) return
    lastDriftCheckRef.current = now

    const driftMs = audio.currentTime * 1000 - elapsedMs
    if (Math.abs(driftMs) > DRIFT_SEEK_MS) {
      audio.currentTime = elapsedMs / 1000
      audio.playbackRate = 1
      lastTimeRef.current = null
    } else if (Math.abs(driftMs) > DRIFT_TOLERANCE_MS) {
      // En avance : on ralentit un peu ; en retard : on accélère un peu.
      audio.playbackRate = 1 - Math.sign(driftMs) * DRIFT_RATE_NUDGE
    } else {
      audio.playbackRate = 1
    }
  }

  /** Compte ce qui a été entendu (pas les sauts). */
  function tallyHeard(audio: HTMLAudioElement) {
    const last = lastTimeRef.current
    const delta = last === null ? 0 : audio.currentTime - last
    if (delta > 0 && delta < 0.5) heardMsRef.current += delta * 1000
    lastTimeRef.current = audio.currentTime
  }

  /** Une image : où en est-on, et que faire. Renvoie `false` quand tout est fini. */
  const tick = useEffectEvent((): boolean => {
    const audio = audioRef.current
    const elapsedMs = expectedMs()
    const isPaused = pausedElapsedMs !== null

    // `ended` ne compte qu'une fois le fichier prêt : le calcul de sa durée passe un instant par la fin.
    const hasEnded = isReadyRef.current && elapsedMs > 0 && audio?.ended === true
    if (elapsedMs >= durationMs || hasEnded) {
      audio?.pause()
      progressRef.current?.style.setProperty("--progress", "1")
      setStatus("finished")
      setCountdown(null)
      return false
    }
    if (elapsedMs < 0) {
      audio?.pause()
      setStatus(isPaused ? "paused" : "countdown")
      setCountdown(Math.ceil(-elapsedMs / 1000))
      setPositionMs(0)
      progressRef.current?.style.setProperty("--progress", "0")
      return true
    }
    setCountdown(null)
    if (!audio || !isReadyRef.current) {
      setStatus("loading")
      return true
    }
    if (isBlockedRef.current) {
      setStatus("blocked")
      return true
    }

    if (isPaused) {
      // Arrêté une fois au point figé par le serveur (pas un saut à chaque image).
      if (!audio.paused) audio.pause()
      audio.playbackRate = 1
      if (Math.abs(audio.currentTime * 1000 - elapsedMs) > DRIFT_TOLERANCE_MS) audio.currentTime = elapsedMs / 1000
      lastTimeRef.current = null
      setStatus("paused")
      progressRef.current?.style.setProperty("--progress", String(Math.min(elapsedMs / durationMs, 1)))
      setPositionMs(Math.floor(elapsedMs / 1000) * 1000)
      return true
    }

    if (audio.paused) playFrom(audio, elapsedMs)
    else {
      correctDrift(audio, elapsedMs)
      tallyHeard(audio)
    }
    setStatus("playing")

    const shownMs = audio.paused ? elapsedMs : audio.currentTime * 1000
    progressRef.current?.style.setProperty("--progress", String(Math.min(shownMs / durationMs, 1)))
    setPositionMs(Math.floor(shownMs / 1000) * 1000)
    return true
  })

  // La boucle ne tourne que pendant qu'on écoute ; quitter met en silence.
  // `startsAt` / `pausedElapsedMs` : l'horloge partagée a changé (pause, reprise, déplacement).
  useEffect(() => {
    if (!isActive) return
    const audio = audioRef.current
    // Nouvelle horloge (reprise, déplacement) : on s'y cale dès la première image.
    lastDriftCheckRef.current = 0
    let frame = requestAnimationFrame(function loop() {
      if (tick()) frame = requestAnimationFrame(loop)
    })
    return () => {
      cancelAnimationFrame(frame)
      if (audio) {
        audio.pause()
        audio.playbackRate = 1
      }
      lastTimeRef.current = null
    }
  }, [isActive, startsAt, pausedElapsedMs])

  // Fin de l'écoute : le contexte audio est rendu.
  useEffect(
    () => () => {
      meterRef.current?.disconnect()
      if (contextRef.current) closeAudioContext(contextRef.current)
    },
    []
  )

  return {
    status,
    /** Secondes avant le premier son (3, 2, 1) ; `null` une fois parti. */
    countdown,
    positionMs,
    /** À poser sur l'élément qui affiche la progression (`--progress`, de 0 à 1). */
    progressRef,
    /** Volume du vocal (0 à 1), lu à chaque image par l'orbe. */
    getLevel: () => meterRef.current?.getLevel() ?? 0,
    /** Ce qui a été entendu jusqu'ici (ms). */
    getHeardMs: () => heardMsRef.current,
    /** « Touchez pour écouter » : à appeler dans le geste, qui autorise le son. */
    unlock: () => {
      const audio = audioRef.current
      isBlockedRef.current = false
      if (audio && isReadyRef.current && pausedElapsedMs === null) {
        playFrom(audio, Math.max(expectedMs(), 0))
      }
    },
    /** À poser sur un `<audio>` caché. */
    audioProps: {
      ref: audioRef,
      src: url,
      preload: "auto",
      // Requis pour mesurer le son d'un fichier servi par l'API (autre origine).
      crossOrigin: "anonymous",
      onLoadedMetadata: () => {
        const audio = audioRef.current
        if (audio) ensureKnownDuration(audio, () => (isReadyRef.current = true))
      },
    } as const,
  }
}
