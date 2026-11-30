import type { VoiceRecording } from "@/features/chat/lib/voice-recording"

/** Ce qu'on annonce : un vocal (de préférence), ou un message écrit. */
export type Announcement =
  | { kind: "voice"; recording: VoiceRecording }
  | { kind: "text"; content: string }

/** Ce qu'est devenue une annonce (`POST /broadcasts/voice` ou `/text`). */
export interface BroadcastResult {
  /** Amis qui l'ont reçue, chacun dans sa conversation privée. */
  sentTo: string[]
  /** Ceux chez qui elle n'a pas pu partir, et pourquoi. */
  failed: { userId: string; error: string }[]
}
