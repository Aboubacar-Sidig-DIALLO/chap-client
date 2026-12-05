import { ROUTES } from "@/features/auth/lib/routes"
import type { ConversationTarget } from "../types"
import { conversationKey } from "../types"

/** Page de la conversation : avec l'ami, du groupe, ou de l'invitation d'appel. */
export function conversationHref(target: ConversationTarget) {
  if (target.type === "direct") return ROUTES.friend(target.userId)
  if (target.type === "group") return ROUTES.group(target.groupId)
  return ROUTES.callInvite(target.token)
}

const CONVERSATION_PATH = /^\/(amis|groupes)\/([^/]+)\/?$/

/** Clé de la conversation ouverte à cette adresse (voir `conversationKey`), `null` ailleurs. */
export function conversationKeyFromPath(pathname: string): string | null {
  const match = CONVERSATION_PATH.exec(pathname)
  if (!match) return null
  const id = decodeURIComponent(match[2])
  return match[1] === "amis"
    ? conversationKey({ type: "direct", userId: id })
    : conversationKey({ type: "group", groupId: id })
}
