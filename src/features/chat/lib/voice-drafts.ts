import { useEffect, useSyncExternalStore } from "react"
import { voiceDraftStorage } from "./voice-draft-storage"
import type { VoiceRecording } from "./voice-recording"

/** Un vocal enregistré mais pas encore envoyé, mis de côté pour être réécouté. */
export interface VoiceDraft {
  recording: VoiceRecording
  /** Adresse locale du fichier (`blob:`), libérée dès que le vocal est envoyé, jeté ou remplacé. */
  url: string
  /**
   * La conversation a été quittée (ou la page rechargée) sans l'envoyer :
   * « Vocal non envoyé », au retour et dans la liste.
   */
  wasKept: boolean
}

/** Au-delà, la déconnexion n'attend plus l'effacement du disque (il reprendra à la connexion suivante). */
const CLEAR_TIMEOUT_MS = 1500

/**
 * Le vocal en attente de chaque conversation (`conversationKey`), un au plus.
 * Il vit ici plutôt que dans la page : la quitter ne le perd pas. Il est aussi
 * écrit sur le disque (`voiceDraftStorage`), au nom du compte connecté : un
 * rechargement ne le perd pas non plus.
 */
const drafts = new Map<string, VoiceDraft>()
const listeners = new Set<() => void>()
/** Le compte connecté, à qui appartiennent les vocaux ; `null` tant qu'inconnu (rien n'est écrit). */
let ownerId: string | null = null
/** Les écritures sur le disque, une à la fois et dans l'ordre des changements. */
let writes: Promise<unknown> = Promise.resolve()

function notify() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function get(key: string): VoiceDraft | null {
  return drafts.get(key) ?? null
}

/** Met une écriture dans la file. Disque indisponible (navigation privée…) : le vocal reste en mémoire. */
function write(task: () => Promise<unknown>) {
  writes = writes.then(task).catch(() => {})
  return writes
}

function toDraft(recording: VoiceRecording, wasKept: boolean): VoiceDraft {
  return { recording, url: URL.createObjectURL(recording.file), wasKept }
}

function forgetAll() {
  for (const draft of drafts.values()) URL.revokeObjectURL(draft.url)
  drafts.clear()
  notify()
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
    notify()

    // Sur le disque, seul le son compte : marquer un vocal « gardé » ne le réécrit pas.
    const owner = ownerId
    if (!owner || previous?.recording === draft?.recording) return
    void write(() =>
      draft ? voiceDraftStorage.save(owner, key, draft.recording) : voiceDraftStorage.remove(owner, key)
    )
  },

  /** On quitte la conversation : son vocal en attente sera signalé (« Vocal non envoyé »). */
  markKept(key: string) {
    const draft = drafts.get(key)
    if (draft && !draft.wasKept) voiceDrafts.set(key, { ...draft, wasKept: true })
  },

  /**
   * Le compte connecté est connu : ses vocaux gardés reviennent du disque
   * (une fois par compte). Ceux déjà en mémoire, plus récents, l'emportent.
   */
  restore(userId: string) {
    if (ownerId === userId) return
    // Un autre compte que celui d'avant : rien du précédent ne reste en mémoire.
    if (ownerId) forgetAll()
    ownerId = userId

    void write(async () => {
      const restored = await voiceDraftStorage.restore(userId)
      if (ownerId !== userId) return
      for (const { key, recording } of restored) {
        if (!drafts.has(key)) drafts.set(key, toDraft(recording, true))
      }
      if (restored.length > 0) notify()
    })
  },

  /**
   * Déconnexion : les vocaux gardés sont effacés, de la mémoire comme du
   * disque. Rend la main une fois fait, ou au bout de `CLEAR_TIMEOUT_MS` au plus.
   */
  clearAll() {
    ownerId = null
    forgetAll()
    const cleared = write(() => voiceDraftStorage.clear())
    return Promise.race([cleared, new Promise((resolve) => setTimeout(resolve, CLEAR_TIMEOUT_MS))])
  },
}

/** Retrouve, pour ce compte, les vocaux gardés avant un rechargement de la page. */
export function useRestoreVoiceDrafts(userId: string) {
  useEffect(() => {
    voiceDrafts.restore(userId)
  }, [userId])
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
