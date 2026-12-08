import { useEffect, useSyncExternalStore } from "react"
import { applySink, type CallOutput } from "../lib/audio-output"
import { callAudioFocus, getServerCallAudioFocus } from "../lib/call-audio-focus"

/** Hors appel : la sortie par défaut, à plein volume. */
const DEFAULT_OUTPUT: CallOutput = { sinkId: "", volume: 1 }

/** Où en est le son de l'appel : sa sortie, et s'il est baissé pour un vocal. */
export function useCallAudioFocus() {
  return useSyncExternalStore(callAudioFocus.subscribe, callAudioFocus.getSnapshot, getServerCallAudioFocus)
}

/**
 * Un lecteur audio (vocal, note vocale…) qui joue en plein appel : tant qu'il
 * joue, le son de l'appel baisse, et il sort là où sort l'appel — à l'oreille
 * si l'appel est à l'écouteur, pour rester discret. Hors appel, rien ne change.
 */
export function useVoiceOverCall(audioRef: React.RefObject<HTMLAudioElement | null>, isPlaying: boolean) {
  const { output } = useCallAudioFocus()

  useEffect(() => {
    if (!isPlaying) return
    const element = audioRef.current
    if (element) {
      const target = output ?? DEFAULT_OUTPUT
      void applySink(element, target.sinkId)
      element.volume = target.volume
    }
    // Hors appel, tenir la baisse ne coûte rien : personne ne l'écoute.
    return callAudioFocus.hold()
  }, [audioRef, isPlaying, output])
}
