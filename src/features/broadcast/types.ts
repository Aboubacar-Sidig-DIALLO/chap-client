/** Ce qu'est devenu un vocal envoyé à plusieurs (`POST /broadcasts/voice`). */
export interface VoiceBroadcastResult {
  /** Amis qui l'ont reçu, chacun dans sa conversation privée. */
  sentTo: string[]
  /** Ceux chez qui il n'a pas pu partir, et pourquoi. */
  failed: { userId: string; error: string }[]
}
