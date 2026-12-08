"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import { activeCall } from "@/features/call/lib/active-call"
import { type ReactionEmoji, UNSEEN_MESSAGE_TTL_MS } from "../lib/config"
import { lifetimeFor } from "../lib/expiry"
import { createId } from "../lib/id"
import { applyReaction, canReact, findReaction } from "../lib/reactions"
import {
  countUnread,
  getLatestIncomingSeq,
  mergeReceipts,
} from "../lib/receipts"
import type { Presence } from "@/features/social/types"
import { FULL_RIGHTS } from "@/features/social/lib/group-rights"
import {
  createChatSocket,
  listen,
  type ChatSocket,
  type ViewOnceOpenAck,
} from "../lib/socket"
import { ACK_TIMEOUT_MS, ACTION_FAILED, settle } from "../lib/socket-ack"
import { viewOnceItems } from "../lib/view-once"
import { premiereOf } from "@/features/together/lib/premiere"
import { isSealed } from "../types"
import type {
  ActiveUser,
  Attachment,
  ChatMessage,
  ChatUser,
  ConnectionStatus,
  ConversationInfo,
  ConversationRef,
  ConversationUnavailableReason,
  CountdownEvent,
  LiveListener,
  ReadReceipt,
  RoundTableReply,
  SendOptions,
  SendStatus,
  ServerMessage,
  UserActivity,
} from "../types"

/** Délai d'inactivité après lequel on signale la fin de frappe. */
const TYPING_IDLE_MS = 2500
function toChatMessage(message: ServerMessage): ChatMessage {
  return { ...message, status: "sent" }
}

/**
 * Fusionne l'historique serveur avec les messages locaux pas encore confirmés
 * (en cours d'envoi ou en échec), pour ne rien perdre lors d'une reconnexion.
 */
function mergeHistory(history: ServerMessage[], local: ChatMessage[]) {
  const confirmedIds = new Set(history.map((message) => message.id))
  const pending = local.filter(
    (message) => message.status !== "sent" && !confirmedIds.has(message.id)
  )
  return [...history.map(toChatMessage), ...pending]
}

/** Quand le message quitte l'écran de `userId` (ms). */
function endOf(message: ChatMessage, userId: string) {
  return Date.parse(lifetimeFor(message, userId).endsAt)
}

/** Messages encore valides pour `userId` : celui dont l'heure est passée disparaît de l'écran. */
function withoutExpired(messages: ChatMessage[], userId: string, now: number) {
  const kept = messages.filter((message) => endOf(message, userId) > now)
  return kept.length === messages.length ? messages : kept
}

/** Applique les comptes à rebours qui viennent de démarrer ou de changer. */
function withCountdowns(messages: ChatMessage[], events: CountdownEvent[]) {
  const byId = new Map(events.map((event) => [event.messageId, event]))
  return messages.map((message) => {
    const event = byId.get(message.id)
    return event ? { ...message, expiresAt: event.expiresAt, countdown: event.countdown } : message
  })
}

interface UseChatOptions {
  /** Le serveur a refusé la connexion : session expirée ou révoquée. */
  onUnauthorized?: () => void
}

/**
 * Une conversation en temps réel, avec un ami ou dans un groupe.
 * Rien n'est conservé sur l'appareil : les messages vivent en mémoire, et
 * disparaissent une heure après avoir été vus.
 */
export function useChat(
  currentUser: ChatUser,
  conversation: ConversationRef,
  { onUnauthorized }: UseChatOptions = {}
) {
  /** Nom et type de la conversation, connus une fois l'accès vérifié par le serveur. */
  const [conversationInfo, setConversationInfo] = useState<ConversationInfo | null>(null)
  const [unavailableReason, setUnavailableReason] =
    useState<ConversationUnavailableReason | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  /** Groupe : qui a la conversation ouverte. */
  const [onlineUsers, setOnlineUsers] = useState<ChatUser[]>([])
  /** Conversation privée : présence de l'ami dans l'application (`null` tant qu'inconnue). */
  const [friendPresence, setFriendPresence] = useState<Presence | null>(null)
  /** Participants qui écrivent ou enregistrent un vocal. */
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([])
  /** Participants qui écoutent un vocal en ce moment. */
  const [liveListeners, setLiveListeners] = useState<LiveListener[]>([])
  const [receipts, setReceipts] = useState<ReadReceipt[]>([])
  /** Passe à `true` à la réception du premier historique. */
  const [isHistoryLoaded, setIsHistoryLoaded] = useState(false)
  /** Dernier `seq` signalé comme lu par cet onglet. */
  const [readSeq, setReadSeq] = useState(0)
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("connecting")
  /**
   * Textes à vue unique ouverts ici, par id de message. En mémoire seulement,
   * le temps de la conversation : la quitter (`ChatRoom` démonté) les efface.
   */
  const [revealedTexts, setRevealedTexts] = useState<ReadonlyMap<string, string>>(() => new Map())

  // Une connexion par conversation (`ChatRoom` est remonté pour chacune),
  // partagée avec le direct (`useCall`).
  const [socket] = useState<ChatSocket>(() => createChatSocket(conversation))
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** Vocal écouté en ce moment par cet onglet, ré-annoncé après une reconnexion. */
  const listeningRef = useRef<string | null>(null)
  /** Dernière progression d'écoute envoyée, par message (évite les envois en double). */
  const sentProgressRef = useRef(new Map<string, number>())

  const userId = currentUser.id
  const friendId = conversation.type === "direct" ? conversation.userId : null
  const reportUnauthorized = useEffectEvent(() => onUnauthorized?.())

  useEffect(() => {
    function setActivity(user: ChatUser, activity: UserActivity | null) {
      setActiveUsers((current) => {
        const others = current.filter((item) => item.user.id !== user.id)
        return activity ? [...others, { user, activity }] : others
      })
    }

    /** Accuse réception de tous les messages jusqu'à `seq`. */
    function acknowledge(seq: number) {
      if (seq > 0) socket.emit("messages:delivered", seq)
    }

    function markReconnecting() {
      setConnectionStatus("reconnecting")
    }

    const unlisten = listen(socket, {
      connect: () => {
        setConnectionStatus("connected")
        if (listeningRef.current) socket.emit("voice:listening", listeningRef.current)
      },
      disconnect: () => {
        setConnectionStatus("disconnected")
        setActiveUsers([])
        setLiveListeners([])
      },
      connect_error: (error) => {
        setConnectionStatus("disconnected")
        if (error.message === "UNAUTHORIZED") reportUnauthorized()
        // Pas (ou plus) d'accès : inutile de réessayer.
        if (error.message === "FORBIDDEN" || error.message === "BAD_REQUEST") {
          socket.disconnect()
          setUnavailableReason("forbidden")
        }
      },
      "conversation:ready": setConversationInfo,
      "conversation:updated": setConversationInfo,
      "conversation:closed": () => setUnavailableReason("closed"),
      // Sessions fermées (adresse changée, compte supprimé) : le serveur coupe la
      // connexion sans nouvel essai ; on le traite comme une session refusée.
      "session:ended": reportUnauthorized,
      "chat:history": (history) => {
        setMessages((local) => mergeHistory(history, local))
        setIsHistoryLoaded(true)
        // Après une reconnexion, la lecture sera signalée à nouveau (le serveur ignore les doublons).
        setReadSeq(0)
        acknowledge(getLatestIncomingSeq(history, userId))
      },
      "message:new": (message) => {
        setMessages((previous) => [...previous, toChatMessage(message)])
        setActivity(message.author, null)
        acknowledge(message.seq)
      },
      "message:updated": (updated) =>
        setMessages((previous) =>
          previous.map((message) => (message.id === updated.id ? toChatMessage(updated) : message))
        ),
      "message:unsent": ({ messageId }) =>
        setMessages((previous) => previous.filter((message) => message.id !== messageId)),
      "message:deleted": ({ messageId, deletedBy }) =>
        setMessages((previous) =>
          previous.map((message) =>
            message.id === messageId
              ? {
                  ...message,
                  content: "",
                  attachments: [],
                  reactions: [],
                  listenedBy: [],
                  listenProgress: [],
                  viewOnce: undefined,
                  deletedBy,
                }
              : message
          )
        ),
      "voice:listened": ({ messageId, user }) =>
        setMessages((previous) =>
          previous.map((message) =>
            message.id === messageId &&
            !message.listenedBy.some((listener) => listener.id === user.id)
              ? { ...message, listenedBy: [...message.listenedBy, user] }
              : message
          )
        ),
      "voice:progress": ({ messageId, user, percent }) =>
        setMessages((previous) =>
          previous.map((message) =>
            message.id === messageId
              ? {
                  ...message,
                  listenProgress: [
                    ...message.listenProgress.filter((item) => item.user.id !== user.id),
                    { user, percent },
                  ],
                }
              : message
          )
        ),
      "view-once:opened": ({ messageId, user }) => addOpener(messageId, user),
      "message:reactions": ({ messageId, reactions }) =>
        setMessages((previous) =>
          previous.map((message) =>
            message.id === messageId ? { ...message, reactions } : message
          )
        ),
      "voice:listening": ({ messageId, user }) =>
        setLiveListeners((current) => {
          const others = current.filter((item) => item.user.id !== user.id)
          return messageId ? [...others, { user, messageId }] : others
        }),
      "receipts:update": (updates) =>
        setReceipts((current) => mergeReceipts(current, updates)),
      "messages:countdown": (events) =>
        setMessages((previous) => withCountdowns(previous, events)),
      "users:online": setOnlineUsers,
      "friend:presence": ({ userId: changedUserId, online, lastSeenAt }) => {
        if (changedUserId === friendId) setFriendPresence({ online, lastSeenAt })
      },
      activity: ({ user, activity }) => {
        if (user.id !== userId) setActivity(user, activity)
      },
    })
    socket.io.on("reconnect_attempt", markReconnecting)
    socket.connect()

    return () => {
      clearTimeout(typingTimeoutRef.current)
      typingTimeoutRef.current = undefined
      unlisten()
      socket.io.off("reconnect_attempt", markReconnecting)
      // En plein appel, la connexion le porte : elle reste ouverte jusqu'à ce qu'on raccroche.
      if (!activeCall.retainSocket(socket)) socket.disconnect()
    }
  }, [socket, userId, friendId])

  // Application de l'instant : chaque message disparaît une heure après avoir été vu,
  // à la seconde près (son compte à rebours arrive à zéro sous les yeux de l'utilisateur).
  // Un seul minuteur, réglé sur le prochain à partir.
  const nextExpiry = Math.min(...messages.map((message) => endOf(message, userId)))
  useEffect(() => {
    if (!Number.isFinite(nextExpiry)) return
    const timeout = setTimeout(
      () => setMessages((current) => withoutExpired(current, userId, Date.now())),
      Math.max(0, nextExpiry - Date.now())
    )
    return () => clearTimeout(timeout)
  }, [nextExpiry, userId])

  /** Un destinataire a ouvert ce message à vue unique (une seule fois). */
  function addOpener(messageId: string, user: ChatUser) {
    setMessages((previous) =>
      previous.map((message) => {
        const { viewOnce } = message
        if (message.id !== messageId || !viewOnce) return message
        if (viewOnce.openedBy.some((item) => item.id === user.id)) return message
        return { ...message, viewOnce: { ...viewOnce, openedBy: [...viewOnce.openedBy, user] } }
      })
    )
  }

  function updateMessage(id: string, update: Partial<ChatMessage>) {
    setMessages((previous) =>
      previous.map((message) =>
        message.id === id ? { ...message, ...update } : message
      )
    )
  }

  function setMessageStatus(id: string, status: SendStatus) {
    updateMessage(id, { status })
  }

  function deliver(message: ChatMessage) {
    // Hors connexion, l'envoi attend la reconnexion ; sans réponse à temps, il est en échec.
    socket
      .timeout(ACK_TIMEOUT_MS)
      .emit(
        "message:send",
        {
          id: message.id,
          content: message.content,
          attachmentIds: message.attachments.map((attachment) => attachment.id),
          viewOnce: message.viewOnce !== undefined,
          important: message.important,
          together: isSealed(message),
          ...(message.roundTable && { roundTable: { question: message.roundTable.question } }),
          replyTo: message.replyTo,
          mentions: message.mentions?.map(({ id }) => id),
        },
        (error, response) => {
          if (error || !response.ok) {
            setMessageStatus(message.id, "failed")
            return
          }
          // La version serveur fait foi (horodatage notamment).
          updateMessage(message.id, toChatMessage(response.message))
        }
      )
  }

  function stopTyping() {
    if (!typingTimeoutRef.current) return

    clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = undefined
    socket.emit("activity", null)
  }

  /** À appeler à chaque frappe : émet « début » une seule fois, puis « fin » après inactivité. */
  function notifyTyping() {
    if (!socket.connected) return

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    else socket.emit("activity", "typing")

    typingTimeoutRef.current = setTimeout(stopTyping, TYPING_IDLE_MS)
  }

  /** Signale aux autres qu'un vocal est en cours d'enregistrement (ou terminé). */
  function setRecording(isRecording: boolean) {
    stopTyping()
    socket.emit("activity", isRecording ? "recording" : null)
  }

  /** Signale le vocal écouté à l'instant (ou `null`) ; seuls les changements sont envoyés. */
  function setListening(messageId: string | null) {
    if (listeningRef.current === messageId) return
    listeningRef.current = messageId
    socket.emit("voice:listening", messageId)
  }

  /**
   * Signale jusqu'où un vocal reçu a été écouté. Seule une avancée est envoyée
   * (au plus une fois par point de pourcentage), le serveur ignorant tout recul.
   * La première part même à 0 % : l'écoute a commencé, son auteur ne peut
   * plus le compléter.
   */
  function reportListenProgress(messageId: string, percent: number) {
    const sent = sentProgressRef.current.get(messageId)
    if (sent !== undefined && percent <= sent) return
    sentProgressRef.current.set(messageId, percent)
    socket.emit("voice:progress", { messageId, percent })
  }

  /** Signale un vocal reçu écouté jusqu'au bout (une seule fois par message). */
  function markListened(message: ChatMessage) {
    const alreadyListened = message.listenedBy.some((user) => user.id === userId)
    if (message.author.id === userId || alreadyListened) return

    // Mise à jour immédiate : le vocal cesse aussitôt d'être « non écouté ».
    updateMessage(message.id, {
      listenedBy: [...message.listenedBy, currentUser],
    })
    socket.emit("voice:listened", message.id)
  }

  /**
   * Réagit à un message, ou à un moment de son vocal (`atMs`, « 🔥 à 0:42 ») :
   * à la même place, une réaction différente remplace la sienne, la même la
   * retire (`lib/reactions.ts`). Affiché tout de suite, puis confirmé par le
   * serveur (diffusion à tous). Refusée ou restée sans réponse, elle s'efface :
   * on ne montre jamais une réaction que les autres ne voient pas.
   */
  function toggleReaction(message: ChatMessage, emoji: ReactionEmoji, atMs?: number) {
    if (!canReact(message, userId)) return
    const isSame = findReaction(message.reactions, userId, atMs)?.emoji === emoji
    const next = isSame ? null : emoji
    const reactions = applyReaction(message.reactions, currentUser, next, atMs)
    if (!reactions) return

    updateMessage(message.id, { reactions })
    socket
      .timeout(ACK_TIMEOUT_MS)
      .emit("message:react", { messageId: message.id, emoji: next, atMs }, (error, response) => {
        if (!error && response.ok) return
        // Seulement si rien n'a changé depuis : une diffusion plus récente fait foi.
        setMessages((previous) =>
          previous.map((item) =>
            item.id === message.id && item.reactions === reactions
              ? { ...item, reactions: message.reactions }
              : item
          )
        )
      })
  }

  /**
   * Supprime un message pour tous (modérateurs d'un groupe). La disparition
   * s'affiche à la confirmation du serveur, diffusée à tous ; renvoie
   * l'erreur à afficher, ou `null`.
   */
  function deleteMessage(messageId: string): Promise<string | null> {
    return new Promise((resolve) =>
      socket.timeout(ACK_TIMEOUT_MS).emit("message:delete", messageId, settle(resolve))
    )
  }

  /** Corrige son message, tant que personne d'autre ne l'a vu. */
  /** `mentionIds` : les membres mentionnés dans le texte corrigé (le serveur garde aussi ceux déjà posés). */
  function editMessage(messageId: string, content: string, mentionIds: string[] = []): Promise<string | null> {
    return new Promise((resolve) =>
      socket
        .timeout(ACK_TIMEOUT_MS)
        .emit("message:edit", { messageId, content, mentions: mentionIds }, settle(resolve))
    )
  }

  /** Retire son message, tant que personne d'autre ne l'a vu : il disparaît sans trace. */
  function unsendMessage(messageId: string): Promise<string | null> {
    return new Promise((resolve) =>
      socket.timeout(ACK_TIMEOUT_MS).emit("message:unsend", messageId, settle(resolve))
    )
  }

  /** Retire une photo, un fichier ou un vocal de son message, aux mêmes conditions. */
  function removeAttachment(messageId: string, attachmentId: string): Promise<string | null> {
    return new Promise((resolve) =>
      socket
        .timeout(ACK_TIMEOUT_MS)
        .emit("message:remove-attachment", { messageId, attachmentId }, settle(resolve))
    )
  }

  /**
   * Complète son dernier vocal par sa version complète (`attachment`, déjà
   * envoyée), tant que personne ne l'a écouté. Le serveur la diffuse à tous
   * (`message:updated`). Renvoie l'erreur (déjà écouté…), ou `null`.
   */
  function extendVoice(messageId: string, attachment: Attachment): Promise<string | null> {
    return new Promise((resolve) =>
      socket
        .timeout(ACK_TIMEOUT_MS)
        .emit("message:extend-voice", { messageId, attachmentId: attachment.id }, settle(resolve))
    )
  }

  /**
   * Répond à un tour de table, d'un vocal déjà envoyé ou par écrit. La
   * réponse du serveur fait foi : le tour de table s'y montre avec les
   * réponses des autres, désormais découvertes. Renvoie l'erreur, ou `null`.
   */
  function answerRoundTable(messageId: string, reply: RoundTableReply): Promise<string | null> {
    const answer = "text" in reply ? { text: reply.text } : { attachmentId: reply.attachment.id }
    return new Promise((resolve) =>
      socket
        .timeout(ACK_TIMEOUT_MS)
        .emit("round-table:answer", { messageId, ...answer }, (error, response) => {
          if (error) return resolve(ACTION_FAILED)
          if (!response.ok) return resolve(response.error)
          updateMessage(messageId, toChatMessage(response.message))
          resolve(null)
        })
    )
  }

  /**
   * Ouvre un message à vue unique : la réponse donne son texte (gardé jusqu'à
   * ce qu'on quitte la conversation) ou de quoi télécharger ses fichiers.
   * Reçu, c'est la seule fois, et il est aussitôt « ouvert » ; envoyé, son
   * auteur le rouvre à volonté, sans compter parmi ceux qui l'ont ouvert.
   */
  function openViewOnce(messageId: string): Promise<ViewOnceOpenAck> {
    const isOwn = messages.some((message) => message.id === messageId && message.author.id === currentUser.id)
    return new Promise((resolve) =>
      socket.timeout(ACK_TIMEOUT_MS).emit("view-once:open", messageId, (error, response) => {
        if (error) return resolve({ ok: false, error: ACTION_FAILED })
        if (response.ok) {
          const { text } = response
          if (text) setRevealedTexts((previous) => new Map(previous).set(messageId, text))
          if (!isOwn) addOpener(messageId, currentUser)
        }
        resolve(response)
      })
    )
  }

  /**
   * Les pièces jointes doivent déjà avoir été envoyées (`uploadAttachment`).
   * `id` : fixé à l'avance pour un vocal parlé en direct (talkie-walkie), qui
   * le relie à ce direct chez ceux qui l'ont entendu. `viewOnce` : chaque
   * destinataire ne pourra ouvrir les pièces jointes qu'une fois. `important` :
   * un vocal qui passe en tête de l'écoute enchaînée. `together` : un vocal
   * scellé, que l'on lancera pour tous à la fois. `replyTo` : le message
   * (ou le moment d'un vocal) auquel il répond. `mentions` : les membres
   * interpellés par « @Nom » dans le texte.
   */
  function sendMessage(
    content: string,
    attachments: Attachment[] = [],
    {
      id = createId(),
      viewOnce = false,
      important = false,
      together = false,
      roundTable,
      replyTo,
      mentions = [],
    }: SendOptions = {}
  ) {
    const now = Date.now()
    const message: ChatMessage = {
      id,
      author: currentUser,
      content,
      attachments,
      createdAt: new Date(now).toISOString(),
      // Provisoire : le serveur fixe son compte à rebours à la réception. D'ici
      // là, il attend ses destinataires, comme tout message pas encore vu.
      expiresAt: new Date(now + UNSEEN_MESSAGE_TTL_MS).toISOString(),
      countdown: { waitingFor: [], endsAt: {} },
      listenedBy: [],
      listenProgress: [],
      reactions: [],
      // Le texte ou les pièces jointes restent ici le temps de l'envoi ; le serveur ne les diffusera pas.
      ...(viewOnce && { viewOnce: { items: viewOnceItems(content, attachments), openedBy: [] } }),
      // À écouter ensemble : scellé d'emblée, même chez soi (le fichier reste ici le temps de l'envoi).
      ...(together && premiereOf(attachments)),
      // Tour de table : la question part seule, personne n'a encore répondu.
      ...(roundTable && { roundTable: { question: roundTable.question, answers: [] } }),
      ...(replyTo && { replyTo }),
      ...(important && { important: true as const }),
      // Provisoires, comme le reste : le serveur ne garde que les membres bien mentionnés.
      ...(mentions.length > 0 && { mentions }),
      status: "sending",
    }

    stopTyping()
    setMessages((previous) => [...previous, message])
    deliver(message)
  }

  function retryMessage(id: string) {
    const message = messages.find((item) => item.id === id)
    if (!message) return

    setMessageStatus(id, "sending")
    deliver(message)
  }

  /** Signale que l'utilisateur a vu tous les messages jusqu'à `seq` inclus. */
  function markAsRead(seq: number) {
    if (seq <= readSeq) return

    setReadSeq(seq)
    socket.emit("messages:read", seq)
  }

  // Lectures faites ici ou dans un autre onglet du même utilisateur.
  const ownReceipt = receipts.find((receipt) => receipt.user.id === userId)
  const unreadCount = countUnread(
    messages,
    userId,
    Math.max(readSeq, ownReceipt?.readSeq ?? 0)
  )

  return {
    /** Connexion partagée avec le direct (`useCall`). */
    socket,
    conversationInfo,
    /** Vos droits ici ; tout est permis tant que le serveur ne les a pas donnés. */
    rights: conversationInfo?.rights ?? FULL_RIGHTS,
    unavailableReason,
    messages,
    isHistoryLoaded,
    receipts,
    unreadCount,
    /** `seq` du dernier message reçu d'un autre participant. */
    latestIncomingSeq: getLatestIncomingSeq(messages, userId),
    onlineUsers,
    friendPresence,
    activeUsers,
    liveListeners,
    connectionStatus,
    revealedTexts,
    sendMessage,
    retryMessage,
    notifyTyping,
    setRecording,
    markAsRead,
    setListening,
    reportListenProgress,
    markListened,
    toggleReaction,
    deleteMessage,
    editMessage,
    unsendMessage,
    removeAttachment,
    extendVoice,
    openViewOnce,
    answerRoundTable,
  }
}
