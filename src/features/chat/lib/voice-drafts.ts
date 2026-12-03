import { useSyncExternalStore } from "react"
import type { VoiceRecording } from "./voice-recording"

/** Un vocal enregistré mais pas encore envoyé, mis de côté pour être réécouté. */
export interface VoiceDraft {
  recording: VoiceRecording
  /** Adresse locale du fichier (`blob:`), libérée dès que le vocal est envoyé, jeté ou remplacé. */
  url: string
  /**
   * La conversation a été quittée sans l'envoyer (en réécoute, ou en plein
   * enregistrement) : « Vocal non envoyé », au retour et dans la liste.
   */
  wasKept: boolean
}

/**
 * Le vocal en attente de chaque conversation (`conversationKey`), un au plus.
 * Il vit ici plutôt que dans la page : la quitter ne le perd pas.
 *
 * En mémoire seulement : rien n'est écrit sur le disque, tout disparaît en
 * fermant ou rechargeant l'onglet (et donc à la déconnexion).
 */
const drafts = new Map<string, VoiceDraft>()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function get(key: string): VoiceDraft | null {
  return drafts.get(key) ?? null
}

export const voiceDrafts = {
  get,

  /** Remplace le vocal de la conversation (`null` : il n'y en a plus) ; l'ancien fichier est libéré. */
  set(key: string, draft: VoiceDraft | null) {
    const previous = drafts.get(key)
    if (previous === draft) return
    if (previous && previous.url !== draft?.url) URL.revokeObjectURL(previous.url)
    if (draft) drafts.set(key, draft)
    else drafts.delete(key)
    for (const listener of listeners) listener()
  },

  /** On quitte la conversation : son vocal en attente sera signalé (« Vocal non envoyé »). */
  markKept(key: string) {
    const draft = drafts.get(key)
    if (draft && !draft.wasKept) voiceDrafts.set(key, { ...draft, wasKept: true })
  },
}

/** Le vocal en attente de cette conversation, à jour. */
export function useVoiceDraft(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => get(key),
    () => null
  )
}

/** Un vocal attend d'être envoyé dans cette conversation, qu'on a quittée (pour la liste de l'accueil). */
export function useHasVoiceDraft(key: string) {
  return useVoiceDraft(key)?.wasKept ?? false
}
