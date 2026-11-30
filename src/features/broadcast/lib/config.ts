/**
 * Amis qui peuvent recevoir, au plus, une même annonce.
 * À garder synchronisé avec le serveur (`sse/src/broadcast/broadcast.constants.ts`).
 */
export const BROADCAST_MAX_RECIPIENTS = 50

/**
 * Longueur maximale d'une annonce écrite, comme tout message.
 * À garder synchronisé avec le serveur (`sse/src/chat/message-draft.ts`).
 */
export const BROADCAST_MAX_TEXT_LENGTH = 2000
