"use client"

import { createContext, use } from "react"
import type { ReactionEmoji } from "../lib/config"
import { isSeenByOthers } from "../lib/receipts"
import type { ViewOnceOpenAck } from "../lib/socket"
import type { Attachment, ChatMessage, ReadReceipt, RoundTableReply } from "../types"

/** Chaque action renvoie l'erreur à afficher, ou `null` si elle a réussi. */
type MessageRequest = Promise<string | null>

interface MessageActionsValue {
  currentUserId: string
  /** Accusés de lecture : un message vu par un autre ne peut plus changer. */
  receipts: ReadReceipt[]
  /**
   * Peut-on supprimer, pour tous, un message de `authorId` ? Propriétaire ou
   * administrateur du groupe : les siens, et ceux de plus bas que soi.
   */
  canModerate: (authorId: string) => boolean
  edit: (messageId: string, content: string, mentionIds?: string[]) => MessageRequest
  unsend: (messageId: string) => MessageRequest
  removeAttachment: (messageId: string, attachmentId: string) => MessageRequest
  moderate: (messageId: string) => MessageRequest
  /** Ouvre un message à vue unique reçu (une seule fois). */
  openViewOnce: (messageId: string) => Promise<ViewOnceOpenAck>
  /** Textes à vue unique ouverts dans cette conversation, par id de message (effacés en la quittant). */
  revealedTexts: ReadonlyMap<string, string>
  /** Réagit au message, ou à un moment de son vocal (`atMs`) ; la même réaction la retire. */
  react: (message: ChatMessage, emoji: ReactionEmoji, atMs?: number) => void
  /** `false` : rien ne passe (amis bloqués), même une réaction. */
  canReact: boolean
  /** Répond à un tour de table, d'un vocal déjà envoyé ou par écrit. */
  answerRoundTable: (messageId: string, reply: RoundTableReply) => MessageRequest
  /** Pourquoi vous ne pouvez pas envoyer de vocal ici ; `null` : vous le pouvez. */
  voiceRestriction: string | null
  /** Pourquoi vous ne pouvez pas écrire ici ; `null` : vous le pouvez. */
  writeRestriction: string | null
}

const MessageActionsContext = createContext<MessageActionsValue | null>(null)

/** Ce qu'on peut faire sur les messages de la conversation, pour toute la liste. */
export function MessageActionsProvider({
  value,
  children,
}: {
  value: MessageActionsValue
  children: React.ReactNode
}) {
  return <MessageActionsContext value={value}>{children}</MessageActionsContext>
}

/** Ouvre un message à vue unique reçu ; `null` hors d'une conversation. */
export function useOpenViewOnce() {
  return use(MessageActionsContext)?.openViewOnce ?? null
}

/** Le texte d'un message à vue unique ouvert ici ; `null` s'il ne l'a pas été, ou plus (conversation quittée). */
export function useRevealedText(messageId: string) {
  return use(MessageActionsContext)?.revealedTexts.get(messageId) ?? null
}

/** De quoi réagir à un message (ou à un moment de son vocal) ; `null` hors d'une conversation. */
export function useReactions() {
  const context = use(MessageActionsContext)
  return context && { currentUserId: context.currentUserId, react: context.react, canReact: context.canReact }
}

/** De quoi répondre à un tour de table ; `null` hors d'une conversation. */
export function useRoundTableActions() {
  const context = use(MessageActionsContext)
  return (
    context && {
      currentUserId: context.currentUserId,
      answer: context.answerRoundTable,
      voiceRestriction: context.voiceRestriction,
      writeRestriction: context.writeRestriction,
    }
  )
}

/**
 * - `unsend` : son auteur le retire ; personne ne l'a vu, il disparaît sans trace.
 * - `moderate` : un modérateur le supprime pour tous ; une mention reste.
 */
export type MessageRemoval = "unsend" | "moderate"

export interface MessageActions {
  /** Encore modifiable par son auteur : personne d'autre ne l'a vu. */
  isChangeable: boolean
  canEdit: boolean
  removal: MessageRemoval | null
  /** Pièces jointes que l'auteur peut retirer une à une (s'il reste autre chose après). */
  removableAttachments: Attachment[]
  edit: (content: string, mentionIds?: string[]) => MessageRequest
  remove: () => MessageRequest
  removeAttachment: (attachment: Attachment) => MessageRequest
}

/**
 * Les actions permises sur un message. Son auteur le modifie, le supprime ou
 * en retire une pièce jointe tant que personne d'autre ne l'a vu ; un
 * modérateur le supprime à tout moment. Le serveur revérifie chaque demande.
 */
export function useMessageActions(message: ChatMessage): MessageActions | null {
  const context = use(MessageActionsContext)
  if (!context || message.status !== "sent" || message.deletedBy || message.call) return null

  const isOwn = message.author.id === context.currentUserId
  const isChangeable = isOwn && !isSeenByOthers(message, context.receipts)
  const removal: MessageRemoval | null = isChangeable
    ? "unsend"
    : context.canModerate(message.author.id)
      ? "moderate"
      : null
  // Une pièce jointe seule, sans texte : la retirer, c'est supprimer le message.
  const hasOtherContent = message.content !== "" || message.attachments.length > 1

  return {
    isChangeable,
    canEdit: isChangeable && message.content !== "",
    removal,
    removableAttachments: isChangeable && hasOtherContent ? message.attachments : [],
    edit: (content, mentionIds) => context.edit(message.id, content, mentionIds),
    remove: () => (removal === "unsend" ? context.unsend(message.id) : context.moderate(message.id)),
    removeAttachment: (attachment) => context.removeAttachment(message.id, attachment.id),
  }
}
