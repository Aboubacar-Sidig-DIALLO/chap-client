"use client"

import { useEffect, useRef, useState } from "react"
import { playSound } from "@/components/ui-sounds"
import { isQuietNow } from "@/features/quiet-mode/lib/quiet-store"
import { EXPIRY_CHECK_INTERVAL_MS } from "@/features/chat/lib/config"
import { getErrorMessage } from "@/lib/api"
import { socialApi } from "../lib/api"
import { isMuted } from "../lib/group-mute"
import {
  addUnread,
  clearUnread,
  countUnread,
  hasUnreadMention,
  fromServer,
  removeUnread,
  removeUnreadMany,
  withoutExpired,
  type UnreadByConversation,
  type UnreadMessage,
} from "../lib/unread"
import {
  conversationKey,
  type ConversationRef,
  type FriendLink,
  type FriendRequestInput,
  type FriendsOverview,
  type GroupInvitation,
  type GroupSummary,
  type JoinStatus,
  type MessageNotice,
  type NewGroupInput,
  type Relation,
  type SocialNotice,
} from "../types"
import { useSocialEvents } from "./use-social-events"

const CONNECTION_ERROR = "Connexion au serveur impossible. Nouvel essai en cours…"

/** Amis, groupes, invitations de groupe reçues et messages non lus, chargés en parallèle. */
async function fetchSocial() {
  const [overview, groups, invitations, unread] = await Promise.all([
    socialApi.getFriends(),
    socialApi.getGroups(),
    socialApi.getGroupInvitations(),
    socialApi.getUnread(),
  ])
  return { overview, groups, invitations, unread }
}

/** Un message annoncé en direct, à compter dans cette conversation. */
interface LiveUnread {
  key: string
  message: UnreadMessage
}

/** Ce qui peut être annoncé sur l'accueil : un événement social ou un nouveau message. */
export type HomeNotice = SocialNotice | ({ type: "message" } & MessageNotice)

/** Annonce affichée à l'écran ; `id` distingue deux annonces successives identiques. */
export interface AnnouncedNotice {
  id: number
  notice: HomeNotice
}

/**
 * Amis, demandes et groupes de l'utilisateur connecté, avec les actions qui
 * les modifient. Tenus à jour en temps réel : une demande reçue apparaît
 * aussitôt, sans recharger la page.
 *
 * `activeKey` : conversation ouverte à l'écran ; ses messages sont lus sur place,
 * ils ne sont ni comptés ni annoncés.
 */
export function useSocial(activeKey: string | null = null) {
  const [overview, setOverview] = useState<FriendsOverview | null>(null)
  const [groups, setGroups] = useState<GroupSummary[] | null>(null)
  const [invitations, setInvitations] = useState<GroupInvitation[]>([])
  const [error, setError] = useState<string | null>(null)
  const [announced, setAnnounced] = useState<AnnouncedNotice | null>(null)
  /**
   * Messages non lus, par conversation (voir `conversationKey`) : ceux reçus
   * pendant l'absence, chargés à la connexion, puis ceux qui arrivent en direct.
   */
  const [unread, setUnread] = useState<UnreadByConversation>({})
  /** Messages annoncés en direct pendant le chargement en cours : la réponse a pu les manquer. */
  const liveDuringLoadRef = useRef<LiveUnread[]>([])
  // La conversation qu'on ouvre, comme celle qu'on quitte (on vient d'y tout
  // voir), est lue : état ajusté pendant le rendu.
  const [openedKey, setOpenedKey] = useState(activeKey)
  if (activeKey !== openedKey) {
    setOpenedKey(activeKey)
    setUnread((current) =>
      [openedKey, activeKey].reduce((next, key) => (key ? clearUnread(next, key) : next), current)
    )
  }

  // Application de l'instant : un message expiré a disparu, il ne compte plus.
  useEffect(() => {
    const interval = setInterval(
      () => setUnread((current) => withoutExpired(current, Date.now())),
      EXPIRY_CHECK_INTERVAL_MS
    )
    return () => clearInterval(interval)
  }, [])
  /** Numéro du dernier chargement lancé : une réponse dépassée est ignorée. */
  const latestLoadRef = useRef(0)
  const noticeCountRef = useRef(0)

  async function reload() {
    const load = ++latestLoadRef.current
    liveDuringLoadRef.current = []
    try {
      const data = await fetchSocial()
      if (load !== latestLoadRef.current) return
      setOverview(data.overview)
      setGroups(data.groups)
      setInvitations(data.invitations)
      // Le serveur fait foi ; s'y ajoutent les messages annoncés pendant le chargement.
      const live = liveDuringLoadRef.current
      setUnread(
        live.reduce(
          (current, { key, message }) => addUnread(current, key, message),
          fromServer(data.unread)
        )
      )
      setError(null)
    } catch (loadError) {
      if (load === latestLoadRef.current) setError(getErrorMessage(loadError))
    }
  }

  function announce(notice: HomeNotice) {
    setAnnounced({ id: ++noticeCountRef.current, notice })
    // Heures calmes : l'annonce s'affiche, sans bruit.
    if (isQuietNow()) return
    // Messages : tonalités douces distinctes (texte / vocal) ; le reste garde le « pop ».
    if (notice.type === "message") {
      playSound(notice.kind === "voice" ? "voice-note" : "message", 0.45)
      return
    }
    playSound("pop")
  }

  /** Le message vient-il d'un groupe que vous avez mis en sourdine ? */
  function isMutedGroup({ conversation }: MessageNotice) {
    if (conversation.type !== "group") return false
    const group = groups?.find((item) => item.id === conversation.groupId)
    return isMuted(group?.mute ?? null, Date.now())
  }

  useSocialEvents({
    onConnect: () => void reload(),
    onChange: (notice) => {
      void reload()
      if (notice) announce(notice)
    },
    onMessage: (notice) => {
      if (notice.conversation.type === "call-invite") return
      const key = conversationKey(notice.conversation)
      if (key === activeKey) return
      const message = {
        id: notice.messageId,
        expiresAt: Date.parse(notice.expiresAt),
        ...(notice.mentioned && { mentioned: true }),
      }
      liveDuringLoadRef.current.push({ key, message })
      setUnread((current) => addUnread(current, key, message))
      // Groupe en sourdine : le message se compte, sans annonce ni son. Une mention passe quand même.
      if (!notice.mentioned && isMutedGroup(notice)) return
      announce({ type: "message", ...notice })
    },
    // Retiré par son auteur (ou supprimé) avant d'être lu : décompté, et son annonce s'efface.
    onMessageRemoved: ({ conversation, messageId }) => {
      if (conversation.type === "call-invite") return
      liveDuringLoadRef.current = liveDuringLoadRef.current.filter((item) => item.message.id !== messageId)
      setUnread((current) => removeUnread(current, conversationKey(conversation), messageId))
      setAnnounced((current) =>
        current?.notice.type === "message" && current.notice.messageId === messageId ? null : current
      )
    },
    // Lus sur un autre écran (ou celui-ci) : la pastille suit partout, et leur annonce s'efface.
    onMessagesRead: ({ conversation, messageIds }) => {
      if (conversation.type === "call-invite") return
      const seen = new Set(messageIds)
      liveDuringLoadRef.current = liveDuringLoadRef.current.filter((item) => !seen.has(item.message.id))
      setUnread((current) => removeUnreadMany(current, conversationKey(conversation), messageIds))
      setAnnounced((current) =>
        current?.notice.type === "message" && seen.has(current.notice.messageId) ? null : current
      )
    },
    // Présence d'un ami : mise à jour sur place, sans recharger les listes.
    onPresence: ({ userId, online, lastSeenAt }) => {
      setOverview((current) =>
        current && {
          ...current,
          friends: current.friends.map((friend) =>
            friend.id === userId ? { ...friend, presence: { online, lastSeenAt } } : friend
          ),
        }
      )
    },
    // Appel commencé, rejoint, quitté ou terminé : la ligne de l'ami ou du groupe suit.
    onCallChanged: ({ conversation, call }) => {
      if (conversation.type === "group") {
        setGroups((current) =>
          current && current.map((group) => (group.id === conversation.groupId ? { ...group, call } : group))
        )
      } else if (conversation.type === "direct") {
        setOverview((current) =>
          current && {
            ...current,
            friends: current.friends.map((friend) =>
              friend.id === conversation.userId ? { ...friend, call } : friend
            ),
          }
        )
      }
    },
    // Sans données à afficher, on explique l'attente ; sinon les listes restent visibles.
    onConnectError: () => {
      if (!overview) setError(CONNECTION_ERROR)
    },
  })

  /** Exécute une action ; en cas d'échec, l'erreur s'affiche et rien n'est levé. */
  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    try {
      const result = await action()
      setError(null)
      return result
    } catch (actionError) {
      setError(getErrorMessage(actionError))
      return undefined
    }
  }

  /**
   * Envoie une demande, avec son mot. Lève l'erreur : le formulaire
   * l'affiche sur place. Les listes se rechargent ensuite.
   */
  async function requestFriend(userId: string, input: FriendRequestInput): Promise<FriendLink> {
    const result = await socialApi.addFriend(userId, input)
    await reload()
    return result
  }

  /**
   * Accepte une demande reçue, à ses conditions. Renvoie le nouveau lien
   * (`undefined` en cas d'échec, l'erreur s'affiche sur l'accueil).
   */
  async function addFriend(userId: string): Promise<Relation | undefined> {
    const result = await run(() =>
      socialApi.addFriend(userId, { expiresAt: null, message: null, voiceAttachmentId: null }),
    )
    await reload()
    return result?.relation
  }

  /** Retire un ami, refuse ou annule une demande. */
  async function removeFriend(userId: string): Promise<Relation | undefined> {
    const result = await run(() => socialApi.removeFriend(userId))
    await reload()
    return result?.relation
  }

  /** Bloque un ami (`true`) ou le débloque (`false`) ; vous restez amis. */
  async function setBlocked(userId: string, blocked: boolean) {
    await run(() => (blocked ? socialApi.blockFriend(userId) : socialApi.unblockFriend(userId)))
    await reload()
  }

  /** Pose (ou retire, `null`) l'épingle d'une conversation, sur place. */
  function applyPin(target: ConversationRef, pinnedAt: string | null) {
    if (target.type === "direct") {
      setOverview((current) =>
        current && {
          ...current,
          friends: current.friends.map((friend) => (friend.id === target.userId ? { ...friend, pinnedAt } : friend)),
        }
      )
    } else {
      setGroups((current) =>
        current && current.map((group) => (group.id === target.groupId ? { ...group, pinnedAt } : group))
      )
    }
  }

  /**
   * Épingle une conversation en haut de l'accueil (`true`), ou la remet à sa
   * place. Elle bouge aussitôt ; si le serveur refuse (limite atteinte…),
   * l'erreur s'affiche et les listes reprennent leur état réel.
   */
  async function setPinned(target: ConversationRef, pinned: boolean) {
    applyPin(target, pinned ? new Date().toISOString() : null)
    const done = await run(() => socialApi.setPinned(target, pinned).then(() => true))
    if (!done) await reload()
  }

  /**
   * Demande à rejoindre un groupe public ; déjà invité, on y entre. Renvoie
   * où l'on en est (`undefined` en cas d'échec, l'erreur s'affiche).
   */
  async function requestToJoin(groupId: string): Promise<JoinStatus | undefined> {
    const result = await run(() => socialApi.requestToJoinGroup(groupId))
    if (result?.status === "member") await reload()
    return result?.status
  }

  /** Retire sa demande. Renvoie `true` si c'est fait. */
  async function cancelJoinRequest(groupId: string): Promise<boolean> {
    return (await run(() => socialApi.cancelJoinRequest(groupId).then(() => true))) ?? false
  }

  /** Crée un groupe ; lève l'erreur pour que le formulaire l'affiche sur place. */
  async function createGroup(input: NewGroupInput) {
    const group = await socialApi.createGroup(input)
    setGroups((current) => [group, ...(current ?? [])])
    return group
  }

  /**
   * Rejoint le groupe de l'invitation. Renvoie le groupe rejoint ; en cas
   * d'échec (invitation devenue caduque…), l'erreur s'affiche et la liste se met à jour.
   */
  async function acceptInvitation(invitationId: string): Promise<GroupSummary | undefined> {
    const group = await run(() => socialApi.acceptGroupInvitation(invitationId))
    await reload()
    return group
  }

  /** Refuse l'invitation : on ne rejoint pas le groupe. */
  async function declineInvitation(invitationId: string) {
    await run(() => socialApi.declineGroupInvitation(invitationId))
    await reload()
  }

  return {
    overview,
    groups,
    /** Invitations à rejoindre un groupe, en attente de réponse (la plus récente d'abord). */
    invitations,
    error,
    dismissError: () => setError(null),
    /** Dernier événement à annoncer (demande reçue, acceptée, invitation à un groupe). */
    announced,
    dismissAnnounced: () => setAnnounced(null),
    /** Nombre de messages non lus d'une conversation reçus sur l'accueil. */
    // La conversation ouverte se lit sur place : elle ne compte jamais.
    unreadCount: (key: string) => (key === activeKey ? 0 : countUnread(unread, key)),
    /** Un message non lu de la conversation vous mentionne (« @ » sur sa ligne). */
    hasUnreadMention: (key: string) => key !== activeKey && hasUnreadMention(unread, key),
    reload,
    requestFriend,
    addFriend,
    removeFriend,
    setBlocked,
    setPinned,
    createGroup,
    requestToJoin,
    cancelJoinRequest,
    acceptInvitation,
    declineInvitation,
  }
}
