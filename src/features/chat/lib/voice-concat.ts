import { WAVEFORM_BARS } from "./config"
import type { VoiceRecording } from "./voice-recording"

/**
 * Mettre deux vocaux bout à bout (« enchaîner sur son dernier vocal ») : les
 * deux enregistrements sont décodés, réunis, puis réécrits en un seul
 * fichier WAV, lisible par tous les navigateurs. Mono 16 kHz, 16 bits : la
 * qualité d'un appel en haute définition, environ 2 Mo par minute.
 */

/** Fréquence d'échantillonnage du vocal réuni : largement assez pour la voix. */
const SAMPLE_RATE = 16_000

/** Décode un enregistrement en échantillons mono, à `SAMPLE_RATE`. */
async function decode(file: Blob): Promise<Float32Array> {
  // Un contexte hors ligne décode sans rien jouer, et rééchantillonne à sa propre fréquence.
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE)
  const buffer = await context.decodeAudioData(await file.arrayBuffer())
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0)

  const mono = new Float32Array(buffer.length)
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel)
    for (let index = 0; index < data.length; index++) mono[index] += data[index] / buffer.numberOfChannels
  }
  return mono
}

/** Échantillons → fichier WAV (PCM 16 bits, mono). */
function encodeWav(samples: Float32Array): Blob {
  const bytesPerSample = 2
  const dataSize = samples.length * bytesPerSample
  const view = new DataView(new ArrayBuffer(44 + dataSize))
  const writeText = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index++) view.setUint8(offset + index, text.charCodeAt(index))
  }

  writeText(0, "RIFF")
  view.setUint32(4, 36 + dataSize, true)
  writeText(8, "WAVE")
  writeText(12, "fmt ")
  view.setUint32(16, 16, true) // taille du bloc « fmt »
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE * bytesPerSample, true) // octets par seconde
  view.setUint16(32, bytesPerSample, true) // octets par échantillon
  view.setUint16(34, 16, true) // bits par échantillon
  writeText(36, "data")
  view.setUint32(40, dataSize, true)

  samples.forEach((sample, index) => {
    const clamped = Math.max(-1, Math.min(1, sample))
    view.setInt16(44 + index * bytesPerSample, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
  })
  return new Blob([view], { type: "audio/wav" })
}

/** Ramène une forme d'onde à `bars` barres (le pic de chaque tranche). */
function resample(levels: number[], bars: number) {
  if (levels.length === 0) return Array.from({ length: bars }, () => 0)
  return Array.from({ length: bars }, (_, index) => {
    const start = Math.floor((index * levels.length) / bars)
    const end = Math.max(start + 1, Math.floor(((index + 1) * levels.length) / bars))
    return Math.max(...levels.slice(start, end))
  })
}

/** Les deux formes d'onde côte à côte, chacune à proportion de sa durée. */
export function mergeWaveforms(first: VoiceRecording, second: VoiceRecording, bars = WAVEFORM_BARS) {
  const total = first.durationMs + second.durationMs
  const firstBars = Math.min(bars - 1, Math.max(1, Math.round((bars * first.durationMs) / total)))
  return [...resample(first.waveform, firstBars), ...resample(second.waveform, bars - firstBars)]
}

/**
 * Peut-on encore reprendre ce vocal ? Il faut lui laisser de quoi ajouter
 * une suite audible avant la durée maximale.
 */
export function canContinue(recording: VoiceRecording, maxDurationMs: number, minTailMs: number) {
  return recording.durationMs + minTailMs < maxDurationMs
}

/** Le vocal complet : `first`, puis `second`, en un seul fichier. */
export async function concatRecordings(first: VoiceRecording, second: VoiceRecording): Promise<VoiceRecording> {
  const [head, tail] = await Promise.all([decode(first.file), decode(second.file)])
  const samples = new Float32Array(head.length + tail.length)
  samples.set(head)
  samples.set(tail, head.length)

  const name = first.file.name.replace(/\.[^.]+$/, "") || "vocal"
  return {
    file: new File([encodeWav(samples)], `${name}.wav`, { type: "audio/wav" }),
    durationMs: Math.round((samples.length / SAMPLE_RATE) * 1000),
    waveform: mergeWaveforms(first, second),
  }
}
