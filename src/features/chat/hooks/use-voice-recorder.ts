"use client"

import { useEffect, useRef, useState } from "react"
import {
  getMicrophoneErrorMessage,
  startVoiceRecording,
  type VoiceRecording,
  type VoiceRecordingSession,
} from "../lib/voice-recording"

export type RecorderStatus = "idle" | "starting" | "recording" | "paused"

interface UseVoiceRecorderOptions {
  maxDurationMs: number
  /** Appelé une fois, quand la durée maximale est atteinte. */
  onMaxDuration: () => void
  /**
   * Démontage en plein enregistrement (on quitte la page) : l'enregistrement
   * est terminé plutôt qu'abandonné, et le vocal (à venir) remis ici. Absent :
   * il est abandonné.
   */
  onInterrupted?: (recording: Promise<VoiceRecording>) => void
}

/**
 * Enregistrement d'un message vocal, piloté par `start`, `stop` et `cancel`.
 * Le micro n'est ouvert que pendant l'enregistrement, et toujours libéré au
 * démontage.
 */
export function useVoiceRecorder({ maxDurationMs, onMaxDuration, onInterrupted }: UseVoiceRecorderOptions) {
  const sessionRef = useRef<VoiceRecordingSession | null>(null)
  /** Incrémenté à chaque annulation : un micro qui s'ouvre trop tard est refermé aussitôt. */
  const generationRef = useRef(0)
  // Toujours la dernière version des rappels : appelés depuis le minuteur, ou au démontage.
  const onMaxDurationRef = useRef(onMaxDuration)
  const onInterruptedRef = useRef(onInterrupted)
  useEffect(() => {
    onMaxDurationRef.current = onMaxDuration
    onInterruptedRef.current = onInterrupted
  })

  const [status, setStatus] = useState<RecorderStatus>("idle")
  const [elapsedMs, setElapsedMs] = useState(0)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Démontage : le micro est toujours libéré ; le vocal en cours, terminé et
  // remis si on le demande (`onInterrupted`), sinon abandonné.
  useEffect(
    () => () => {
      generationRef.current++
      const session = sessionRef.current
      sessionRef.current = null
      if (!session) return
      const handOver = onInterruptedRef.current
      if (handOver) handOver(session.stop())
      else session.cancel()
    },
    []
  )

  function reset() {
    sessionRef.current = null
    setStream(null)
    setStatus("idle")
    setElapsedMs(0)
  }

  /**
   * Ouvre le micro et commence à enregistrer (à appeler depuis un geste de
   * l'utilisateur). `offsetMs` : la suite d'un vocal repris, dont la durée
   * compte déjà, au chronomètre comme pour la durée maximale.
   */
  async function start({ offsetMs = 0 }: { offsetMs?: number } = {}) {
    if (status !== "idle") return

    const generation = ++generationRef.current
    let hasReachedMax = false
    setError(null)
    setElapsedMs(offsetMs)
    setStatus("starting")

    try {
      const session = await startVoiceRecording({
        onTick: ({ elapsedMs: sessionMs }) => {
          const elapsedMs = offsetMs + sessionMs
          setElapsedMs(elapsedMs)
          if (elapsedMs >= maxDurationMs && !hasReachedMax) {
            hasReachedMax = true
            onMaxDurationRef.current()
          }
        },
      })

      // Annulé pendant la demande d'autorisation : on referme tout de suite.
      if (generation !== generationRef.current) return session.cancel()

      sessionRef.current = session
      setStream(session.stream)
      setStatus("recording")
    } catch (recordingError) {
      if (generation !== generationRef.current) return
      setError(getMicrophoneErrorMessage(recordingError))
      setStatus("idle")
    }
  }

  /** Suspend l'enregistrement (micro muet, chronomètre arrêté), sans rien perdre. */
  function pause() {
    if (status !== "recording") return
    sessionRef.current?.pause()
    setStatus("paused")
  }

  /** Reprend l'enregistrement suspendu, dans le même vocal. */
  function resume() {
    if (status !== "paused") return
    sessionRef.current?.resume()
    setStatus("recording")
  }

  /** Termine l'enregistrement (même en pause) ; `null` s'il n'avait pas encore commencé. */
  async function stop(): Promise<VoiceRecording | null> {
    const session = sessionRef.current
    if (!session) return null

    reset()
    return session.stop()
  }

  /** Abandonne l'enregistrement (même s'il est encore en train de démarrer). */
  function cancel() {
    generationRef.current++
    sessionRef.current?.cancel()
    reset()
  }

  return {
    status,
    elapsedMs,
    /** Flux du micro pendant l'enregistrement, pour l'orbe. */
    stream,
    error,
    clearError: () => setError(null),
    start,
    pause,
    resume,
    stop,
    cancel,
  }
}
