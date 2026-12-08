import type { CallOutput } from "./audio-output"

/**
 * Écouter un vocal en plein appel : pendant qu'il joue, le son de l'appel
 * baisse (sans se couper) et le vocal sort là où sort l'appel — à l'oreille
 * s'il est à l'écouteur. Le vocal ne passe jamais dans l'appel : seul le micro
 * y est envoyé, et l'annulation d'écho du navigateur retire de ce micro ce que
 * l'appareil joue lui-même.
 *
 * Ce module relie les deux côtés sans qu'ils se connaissent :
 * - la couche de l'appel publie sa sortie (`setOutput`) et suit `isDucked` ;
 * - chaque lecteur audio tient la baisse (`hold`) le temps de sa lecture.
 */

/** Le temps de garder l'appel baissé après un vocal : l'enchaînement de deux vocaux ne le fait pas remonter. */
const RELEASE_DELAY_MS = 800

export interface CallAudioFocusState {
  /** Sortie de l'appel en cours ; `null` hors appel. */
  output: CallOutput | null
  /** Un vocal joue : l'appel est baissé. */
  isDucked: boolean
}

let state: CallAudioFocusState = { output: null, isDucked: false }
const listeners = new Set<() => void>()
const holds = new Set<symbol>()
let releaseTimer: ReturnType<typeof setTimeout> | undefined

function update(patch: Partial<CallAudioFocusState>) {
  const next = { ...state, ...patch }
  if (next.output === state.output && next.isDucked === state.isDucked) return
  state = next
  for (const listener of listeners) listener()
}

export const callAudioFocus = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  getSnapshot: () => state,

  /** La couche de l'appel annonce sa sortie ; `null` quand l'appel se termine. */
  setOutput(output: CallOutput | null) {
    update({ output })
  },

  /**
   * Un lecteur commence à jouer : l'appel baisse. Renvoie la fonction qui rend
   * la main (sans effet la seconde fois) ; l'appel remonte quand plus personne
   * ne la tient, après un court délai.
   */
  hold() {
    const token = Symbol("voice")
    holds.add(token)
    clearTimeout(releaseTimer)
    update({ isDucked: true })

    return () => {
      if (!holds.delete(token) || holds.size > 0) return
      clearTimeout(releaseTimer)
      releaseTimer = setTimeout(() => {
        if (holds.size === 0) update({ isDucked: false })
      }, RELEASE_DELAY_MS)
    }
  },
}

const SERVER_STATE: CallAudioFocusState = { output: null, isDucked: false }
export const getServerCallAudioFocus = () => SERVER_STATE
