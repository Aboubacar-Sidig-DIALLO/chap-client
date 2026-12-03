"use client"

import { Pause } from "@/components/animate-ui/icons/hugeicons/pause"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { apiUrl } from "@/lib/api"
import { useAudioPlayer } from "../hooks/use-audio-player"
import { VoiceHalo } from "./voice-halo"
import { VoiceScrubber } from "./voice-scrubber"

/** Un court vocal servi par l'API (`/attachments/…`), hors d'une conversation. */
export interface VoiceNote {
  /** Adresse relative à l'API. */
  url: string
  durationMs: number
  /** Amplitudes de 0 à 100. */
  waveform: number[]
}

interface VoiceNotePlayerProps {
  note: VoiceNote
  /** Ce que lit un lecteur d'écran (« Mot vocal de Léa »). */
  label: string
}

/**
 * Écouter un court vocal : l'orbe lecture / pause, qui suit la voix, et
 * l'onde à parcourir. Pour un vocal hors d'une conversation (mot d'une invitation,
 * présentation d'un groupe).
 */
export function VoiceNotePlayer({ note, label }: VoiceNotePlayerProps) {
  const source = apiUrl(note.url)
  const player = useAudioPlayer({ source, knownDurationMs: note.durationMs, rate: 1 })

  return (
    <div className="flex w-full items-center gap-3">
      <audio src={source} {...player.audioProps} />
      <button
        type="button"
        onClick={player.toggle}
        aria-label={player.isPlaying ? `Mettre en pause : ${label}` : `Écouter : ${label}`}
        className="press shrink-0 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <VoiceHalo size={48} tone="voice" isBreathing={!player.isPlaying && player.currentMs === 0}>
          {player.isPlaying ? (
            <Pause size={20} fill="currentColor" />
          ) : (
            <Play size={20} fill="currentColor" className="translate-x-px" />
          )}
        </VoiceHalo>
      </button>
      <VoiceScrubber
        levels={note.waveform}
        progressRef={player.progressRef}
        currentMs={player.currentMs}
        durationMs={player.durationMs}
        onSeek={player.seek}
        label={label}
      />
    </div>
  )
}
