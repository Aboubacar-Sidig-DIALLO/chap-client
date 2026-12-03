"use client"

import { useEffect, useEffectEvent, useState } from "react"
import { Cancel01Icon, StopIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimateIcon } from "@animate-ui/react/icons"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { Delete02 } from "@/components/animate-ui/icons/hugeicons/delete-02"
import { Mic } from "@/components/animate-ui/icons/hugeicons/mic"
import { Pause } from "@/components/animate-ui/icons/hugeicons/pause"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { VoiceHalo, type VoiceHaloTone } from "@/features/chat/components/voice-halo"
import { VoiceScrubber } from "@/features/chat/components/voice-scrubber"
import { useStreamLevel } from "@/features/chat/hooks/use-audio-level"
import { useAudioPlayer } from "@/features/chat/hooks/use-audio-player"
import { useVoiceRecorder } from "@/features/chat/hooks/use-voice-recorder"
import { MAX_VOICE_DURATION_MS, MIN_VOICE_DURATION_MS } from "@/features/chat/lib/config"
import { formatDuration } from "@/features/chat/lib/format"
import { canContinue, concatRecordings } from "@/features/chat/lib/voice-concat"
import type { VoiceRecording } from "@/features/chat/lib/voice-recording"

const ORB_SIZE = 52

/** « 15 s », « 5 min » : la durée maximale, dite simplement. */
function formatMaximum(ms: number) {
  return ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`
}

/**
 * Le vocal enregistré, et son adresse locale (`blob:`) pour la réécoute.
 * Celui qui le garde libère l'adresse quand il s'en défait (`URL.revokeObjectURL`).
 */
export interface Take {
  recording: VoiceRecording
  url: string
}

interface VoiceTakeRecorderProps {
  /** Le vocal enregistré, gardé par le parent (il survit, par exemple, au passage à l'écrit). */
  take: Take | null
  /** Un vocal vient d'être enregistré, ou a été jeté (`null`). */
  onTakeChange: (take: Take | null) => void
  /** Pendant l'envoi : on n'y touche plus. */
  disabled?: boolean
  /** Durée maximale : l'enregistrement s'arrête de lui-même à ce terme. */
  maxDurationMs?: number
  /** L'invitation à enregistrer (« Enregistrez votre message »). */
  prompt?: string
  /** Un enregistrement commence ou s'arrête (micro ouvert, avant même d'avoir une prise). */
  onRecordingChange?: (isRecording: boolean) => void
}

/**
 * Enregistrer une fois, réécouter, reprendre pour ajouter la suite ou
 * recommencer si besoin : un vocal à
 * préparer avant de l'envoyer (annonce à plusieurs, mot d'une invitation…).
 * Un toucher pour commencer, un autre pour terminer (les mains libres, le
 * temps de dire ce qu'on a à dire).
 */
export function VoiceTakeRecorder({
  take,
  onTakeChange,
  disabled = false,
  maxDurationMs = MAX_VOICE_DURATION_MS,
  prompt = "Enregistrez votre message",
  onRecordingChange,
}: VoiceTakeRecorderProps) {
  const [problem, setProblem] = useState<string | null>(null)
  const [isJoining, setIsJoining] = useState(false)

  const recorder = useVoiceRecorder({
    maxDurationMs,
    // Durée maximale atteinte : l'enregistrement s'arrête de lui-même.
    onMaxDuration: () => void finish(),
  })
  const microphoneLevel = useStreamLevel(recorder.stream)
  const player = useAudioPlayer({
    source: take?.url,
    knownDurationMs: take?.recording.durationMs,
    rate: 1,
  })

  async function start() {
    setProblem(null)
    await recorder.start()
  }

  /**
   * « Reprendre » : la suite s'enregistre à la fin du vocal, au lieu de tout
   * recommencer. Il reste de côté pendant ce temps (annuler la suite y ramène).
   */
  function resume() {
    if (!take) return
    player.pause()
    setProblem(null)
    void recorder.start({ offsetMs: take.recording.durationMs })
  }

  async function finish() {
    const tail = await recorder.stop()
    if (!tail) return
    const recording = take ? await join(take.recording, tail) : tail
    if (!recording) return
    if (recording.durationMs < MIN_VOICE_DURATION_MS) {
      setProblem("Trop court — enregistrez un peu plus longtemps")
      return
    }
    onTakeChange({ recording, url: URL.createObjectURL(recording.file) })
  }

  /** La suite, ajoutée à la fin du vocal repris ; `null` si l'assemblage échoue (le vocal reste tel quel). */
  async function join(head: VoiceRecording, tail: VoiceRecording) {
    setIsJoining(true)
    try {
      return await concatRecordings(head, tail)
    } catch {
      setProblem("La suite n'a pas pu être ajoutée : votre vocal est resté tel quel")
      return null
    } finally {
      setIsJoining(false)
    }
  }

  function discard() {
    player.pause()
    onTakeChange(null)
  }

  const isActive = recorder.status !== "idle"
  const reportRecording = useEffectEvent((isRecording: boolean) => onRecordingChange?.(isRecording))
  useEffect(() => {
    reportRecording(isActive)
  }, [isActive])
  /** La suite d'un vocal repris s'enregistre (ou le rejoint). */
  const isContinuing = take !== null && (isActive || isJoining)
  // Pendant une reprise, l'enregistrement passe devant le vocal, gardé de côté.
  const view = isActive || isJoining ? "recording" : take ? "take" : "idle"
  const visibleProblem = recorder.error ?? problem

  return (
    <div className="flex flex-col gap-2">
      <AutoHeight>
        <Swap swapKey={view} className="flex min-h-18 items-center gap-3 rounded-3xl border bg-muted/40 p-3">
          {view === "idle" && (
            <>
              <OrbButton tone="voice" isBreathing disabled={disabled} label="Enregistrer le vocal" onClick={() => void start()}>
                <Mic size={24} />
              </OrbButton>
              <div className="min-w-0">
                <p className="text-sm font-medium">{prompt}</p>
                <p className="text-xs text-muted-foreground">
                  Touchez le micro · {formatMaximum(maxDurationMs)} au plus
                </p>
              </div>
            </>
          )}

          {view === "recording" && (
            <>
              <OrbButton
                tone="recording"
                getLevel={microphoneLevel}
                disabled={recorder.status !== "recording"}
                label="Terminer l'enregistrement"
                onClick={() => void finish()}
              >
                {recorder.status === "recording" ? (
                  <HugeiconsIcon icon={StopIcon} size={20} strokeWidth={2.5} fill="currentColor" />
                ) : (
                  <Spinner size={20} />
                )}
              </OrbButton>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium tabular-nums">
                  <span aria-hidden className="size-2 rounded-full bg-destructive motion-safe:animate-pulse" />
                  <time>{formatDuration(recorder.elapsedMs)}</time>
                </p>
                <p className="text-xs text-muted-foreground">
                  {isJoining
                    ? "Ajout de la suite…"
                    : recorder.status !== "recording"
                      ? "Ouverture du micro…"
                      : isContinuing
                        ? "Suite du vocal · touchez pour terminer"
                        : "Touchez pour terminer"}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isJoining}
                aria-label={isContinuing ? "Annuler la suite et revenir au vocal" : "Annuler l'enregistrement"}
                onClick={recorder.cancel}
                className="size-10 shrink-0 text-muted-foreground"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} />
              </Button>
            </>
          )}

          {view === "take" && take && (
            <>
              <audio src={take.url} {...player.audioProps} />
              <OrbButton
                tone="voice"
                disabled={disabled}
                label={player.isPlaying ? "Mettre en pause" : "Réécouter le vocal"}
                onClick={player.toggle}
              >
                {player.isPlaying ? (
                  <Pause size={22} fill="currentColor" />
                ) : (
                  <Play size={22} fill="currentColor" className="translate-x-0.5" />
                )}
              </OrbButton>
              <VoiceScrubber
                levels={take.recording.waveform}
                progressRef={player.progressRef}
                currentMs={player.currentMs}
                durationMs={player.durationMs}
                onSeek={player.seek}
              />
              {/* Ajouter la suite au même vocal, tant qu'il reste du temps. */}
              {canContinue(take.recording, maxDurationMs, MIN_VOICE_DURATION_MS) && (
                <AnimateIcon animateOnHover animateOnTap asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={disabled}
                    aria-label="Reprendre : ajouter la suite à ce vocal"
                    title="Reprendre : ajouter la suite à ce vocal"
                    onClick={resume}
                    className="size-10 shrink-0 text-voice hover:bg-voice/10 hover:text-voice"
                  >
                    <Mic size={18} />
                  </Button>
                </AnimateIcon>
              )}
              <AnimateIcon animateOnHover animateOnTap asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={disabled}
                  aria-label="Supprimer et recommencer"
                  title="Supprimer et recommencer"
                  onClick={discard}
                  className="size-10 shrink-0 text-muted-foreground hover:text-destructive"
                >
                  <Delete02 size={18} />
                </Button>
              </AnimateIcon>
            </>
          )}
        </Swap>
      </AutoHeight>

      {visibleProblem && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {visibleProblem}
        </p>
      )}
    </div>
  )
}

interface OrbButtonProps {
  tone: VoiceHaloTone
  label: string
  onClick: () => void
  getLevel?: () => number
  isBreathing?: boolean
  disabled?: boolean
  children: React.ReactNode
}

/** L'orbe vocal de l'application, en petit : il écoute le micro, ou respire au repos. */
function OrbButton({ tone, label, onClick, getLevel, isBreathing, disabled, children }: OrbButtonProps) {
  return (
    <AnimateIcon animateOnHover="wiggle" asChild>
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className="shrink-0 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
      >
        <VoiceHalo size={ORB_SIZE} tone={tone} getLevel={getLevel} isBreathing={isBreathing}>
          {children}
        </VoiceHalo>
      </button>
    </AnimateIcon>
  )
}
