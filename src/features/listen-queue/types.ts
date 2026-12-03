import type { Attachment, ChatUser, ConversationRef, VoiceMetadata } from "@/features/chat/types"

/**
 * Un vocal qui attend d'être écouté, dans la file de l'accueil — contrat de
 * l'API, à garder synchronisé avec le serveur (`sse/src/chat/chat.types.ts`).
 */
export interface UnheardVoice {
  /** L'ami qui l'a envoyé, ou le groupe. */
  conversation: ConversationRef
  /** Le nom du groupe (« Rando ») ; `null` entre amis. */
  groupName: string | null
  messageId: string
  author: ChatUser
  /** Le fichier audio, sa durée et sa forme d'onde. */
  voice: Attachment & { voice: VoiceMetadata }
  /** Date ISO 8601 de l'envoi. */
  createdAt: string
  /** Marqué important : il passe en tête de la file. */
  important?: true
  /** Jusqu'où il a déjà été écouté (0 à 99), pour reprendre là. */
  listenedPercent: number
}
