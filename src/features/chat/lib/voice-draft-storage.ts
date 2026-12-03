import type { VoiceRecording } from "./voice-recording"

/**
 * Le disque des vocaux non envoyés (IndexedDB, propre à ce site et à ce
 * navigateur) : de quoi les retrouver après un rechargement de la page.
 *
 * Chaque vocal appartient à un compte : seul celui-ci le retrouve. Il est
 * effacé à la déconnexion, et de lui-même au bout de `MAX_AGE_MS`.
 */

const DB_NAME = "voice-drafts"
const DB_VERSION = 1
const STORE = "drafts"

/** Au-delà, un vocal oublié est effacé : il n'a plus de raison d'attendre. */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

/** Un vocal tel qu'enregistré sur le disque (le son en octets : lisible partout, Safari compris). */
interface StoredDraft {
  /** `userId` et conversation : une entrée par compte et par conversation. */
  id: string
  userId: string
  key: string
  audio: ArrayBuffer
  type: string
  name: string
  durationMs: number
  waveform: number[]
  savedAt: number
}

export interface RestoredDraft {
  key: string
  recording: VoiceRecording
}

let database: Promise<IDBDatabase> | null = null

function open() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB indisponible"))
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  }).catch((error: unknown) => {
    // Refusé (navigation privée, quota…) : on réessaiera à la prochaine écriture.
    database = null
    throw error
  })
  return database
}

/** Une transaction sur les vocaux ; résolue une fois écrite sur le disque. */
async function transact<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void) {
  const db = await open()
  return new Promise<T | undefined>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode)
    const request = work(transaction.objectStore(STORE))
    transaction.oncomplete = () => resolve(request?.result)
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

const idOf = (userId: string, key: string) => `${userId}:${key}`

export const voiceDraftStorage = {
  async save(userId: string, key: string, recording: VoiceRecording) {
    const { file, durationMs, waveform } = recording
    const record: StoredDraft = {
      id: idOf(userId, key),
      userId,
      key,
      audio: await file.arrayBuffer(),
      type: file.type,
      name: file.name,
      durationMs,
      waveform,
      savedAt: Date.now(),
    }
    await transact("readwrite", (store) => store.put(record))
  },

  async remove(userId: string, key: string) {
    await transact("readwrite", (store) => store.delete(idOf(userId, key)))
  },

  /**
   * Les vocaux de ce compte. Ceux d'un autre compte (appareil partagé) et
   * ceux trop anciens sont effacés au passage : rien ne traîne.
   */
  async restore(userId: string): Promise<RestoredDraft[]> {
    const records = (await transact<StoredDraft[]>("readonly", (store) => store.getAll())) ?? []
    const isFresh = (record: StoredDraft) => Date.now() - record.savedAt < MAX_AGE_MS
    const kept = records.filter((record) => record.userId === userId && isFresh(record))
    const stale = records.filter((record) => !kept.includes(record))

    if (stale.length > 0) {
      await transact("readwrite", (store) => {
        for (const record of stale) store.delete(record.id)
      })
    }
    return kept.map((record) => ({
      key: record.key,
      recording: {
        file: new File([record.audio], record.name, { type: record.type }),
        durationMs: record.durationMs,
        waveform: record.waveform,
      },
    }))
  },

  /** Efface tous les vocaux gardés (déconnexion). */
  async clear() {
    await transact("readwrite", (store) => store.clear())
  },
}
