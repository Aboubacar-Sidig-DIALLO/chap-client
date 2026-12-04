"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ROUTES } from "@/features/auth/lib/routes"
import { AutoJoinCall } from "@/features/call/components/auto-join-call"
import { CallMini } from "@/features/call/components/call-mini"
import { CallProvider } from "@/features/call/components/call-provider"
import { CallStage } from "@/features/call/components/call-stage"
import { GuestInviteDialog } from "@/features/call-guests/components/guest-invite-dialog"
import { LiveBanner } from "@/features/call/components/live-banner"
import { ScheduledCallBanner } from "@/features/call/components/scheduled-call-banner"
import { FlashCallButton } from "@/features/call/components/flash-call-button"
import { LiveButton } from "@/features/call/components/live-button"
import { GroupInfoDialog } from "@/features/social/components/group-info/group-info-dialog"
import { ScheduleProvider } from "@/features/scheduled/components/schedule-provider"
import { StartRoundTableButton } from "@/features/round-table/components/start-round-table"
import { TalkieProvider } from "@/features/talkie/components/talkie-provider"
import { TogetherProvider } from "@/features/together/components/together-provider"
import { TogetherStage } from "@/features/together/components/together-stage"
import { clearNotifications } from "@/features/push/lib/push-store"
import { conversationKey } from "@/features/social/types"
import { isCutOff, restrictionNotice } from "@/features/social/lib/group-rights"
import { socialApi } from "@/features/social/lib/api"
import { BlockPersonButton } from "@/features/social/components/block-person-button"
import { getErrorMessage } from "@/lib/api"
import { useAttachmentDrafts } from "../hooks/use-attachment-drafts"
import { useChat } from "../hooks/use-chat"
import { MentionMembersContext } from "../hooks/use-mention-autocomplete"
import { useUnreadTitle } from "../hooks/use-unread-title"
import { useVisualViewport } from "../hooks/use-visual-viewport"
import { useRestoreVoiceDrafts } from "../lib/voice-drafts"
import type { ChatUser, ConversationRef } from "../types"
import { ChatComposer } from "./chat-composer"
import { ChatHeader } from "./chat-header"
import { ConnectionBanner } from "./connection-banner"
import { ConversationUnavailable } from "./conversation-unavailable"
import { FileDropZone } from "./file-drop-zone"
import { FloatingPlayer } from "./floating-player"
import { ImmersivePlayerProvider } from "./immersive-player"
import { MessageActionsProvider } from "./message-actions"
import { MessageList } from "./message-list"
import { PodcastButton } from "./podcast-button"
import { PodcastStartBanner } from "./podcast-start-choice"
import { ReplyProvider } from "./reply-provider"
import { VoicePlaybackProvider } from "./voice-playback"

/** Titre affiché le temps que le serveur confirme la conversation. */
const PENDING_TITLE: Record<ConversationRef["type"], string> = {
  direct: "Conversation",
  group: "Groupe",
}

interface ChatRoomProps {
  currentUser: ChatUser
  /** Un ami ou un groupe. */
  conversation: ConversationRef
  /** La session n'est plus valide (expirée, révoquée) : il faut se reconnecter. */
  onSessionExpired: () => void
  /** Rejoindre l'appel en cours dès l'ouverture ; `onAutoJoinHandled` est appelé une fois fait. */
  autoJoinCall?: boolean
  onAutoJoinHandled?: () => void
}

export function ChatRoom({
  currentUser,
  conversation,
  onSessionExpired,
  autoJoinCall = false,
  onAutoJoinHandled = () => {},
}: ChatRoomProps) {
  const {
    socket,
    conversationInfo,
    rights,
    unavailableReason,
    messages,
    isHistoryLoaded,
    receipts,
    unreadCount,
    latestIncomingSeq,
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
  } = useChat(currentUser, conversation, { onUnauthorized: onSessionExpired })
  const attachments = useAttachmentDrafts()
  const router = useRouter()
  const [isGroupInfoOpen, setIsGroupInfoOpen] = useState(false)
  const [isGuestInviteOpen, setIsGuestInviteOpen] = useState(false)
  const [blockError, setBlockError] = useState<string | null>(null)
  useUnreadTitle(unreadCount)
  // Les vocaux gardés avant un rechargement de la page reviennent, pour ce compte.
  useRestoreVoiceDrafts(currentUser.id)

  /**
   * Bloque (`true`) ou débloque un ami. La conversation se verrouille ou se
   * rouvre d'elle-même : le serveur renvoie ses nouveaux droits.
   */
  async function setBlocked(userId: string, blocked: boolean) {
    await attempt(() => (blocked ? socialApi.blockFriend(userId) : socialApi.unblockFriend(userId)))
  }

  /** Déverrouille (`false`) votre groupe ; la conversation se rouvre d'elle-même. */
  async function setLocked(groupId: string, locked: boolean) {
    await attempt(() => socialApi.setGroupLocked(groupId, locked))
  }

  /** Lance l'action ; son échec s'affiche en bandeau sous l'en-tête. */
  async function attempt(action: () => Promise<unknown>) {
    setBlockError(null)
    try {
      await action()
    } catch (error) {
      setBlockError(getErrorMessage(error))
    }
  }
  useVisualViewport()

  // Conversation ouverte : ses notifications (messages, appel) n'ont plus lieu d'être.
  const key = conversationKey(conversation)
  useEffect(() => {
    void clearNotifications(key)
  }, [key])

  if (unavailableReason) return <ConversationUnavailable reason={unavailableReason} />

  const title = conversationInfo?.title ?? PENDING_TITLE[conversation.type]
  const isDirect = conversation.type === "direct"
  // Vous avez bloqué cet ami : la conversation reste lisible, mais verrouillée.
  const isBlockedByMe = rights.restrictions.write === "blocking"
  // Votre groupe, que vous avez verrouillé : vous seul pouvez le rouvrir, d'ici même.
  const isLockedByMe =
    conversation.type === "group" && rights.restrictions.write === "locked" && conversationInfo?.role === "owner"
  // Ce que le groupe ou l'ami vous retire, avec la raison en clair (vous : ce que vous avez fait).
  const restrictions = {
    write: isLockedByMe ? "Vous avez verrouillé ce groupe" : restrictionNotice(rights, "write"),
    voice: restrictionNotice(rights, "voice"),
  }
  const restrictedAction =
    conversation.type === "direct" && isBlockedByMe
      ? { label: "Débloquer", onClick: () => void setBlocked(conversation.userId, false) }
      : conversation.type === "group" && isLockedByMe
        ? { label: "Déverrouiller", onClick: () => void setLocked(conversation.groupId, false) }
        : undefined

  // Entre amis : l'ami et sa présence ; en groupe : qui est là.
  const audience =
    conversation.type === "direct"
      ? { type: "direct" as const, friend: { id: conversation.userId, name: title }, friendPresence }
      : {
          type: "group" as const,
          groupId: conversation.groupId,
          photoUrl: conversationInfo?.photoUrl ?? null,
          expiresAt: conversationInfo?.expiresAt ?? null,
          onlineUsers,
          onOpenDetails: () => setIsGroupInfoOpen(true),
        }

  // En groupe : les membres qu'on peut mentionner (« @Nom »), tous sauf soi.
  const mentionMembers = (conversationInfo?.members ?? []).filter((member) => member.id !== currentUser.id)

  // Propriétaire et administrateurs d'un groupe : faire venir les autres membres
  // dans l'appel, ou quelqu'un d'extérieur le temps de l'appel (le serveur revérifie).
  const groupControls =
    conversation.type === "group" && rights.moderate
      ? { groupId: conversation.groupId, onInviteGuest: () => setIsGuestInviteOpen(true) }
      : null

  return (
    // L'appel (audio / vidéo) partage la connexion du chat.
    <CallProvider
      socket={socket}
      callKey={key}
      isDirect={isDirect}
      title={title}
      currentUserId={currentUser.id}
      groupControls={groupControls}
    >
      {autoJoinCall && <AutoJoinCall onHandled={onAutoJoinHandled} />}
      {conversation.type === "group" && groupControls && (
        <GuestInviteDialog
          groupId={conversation.groupId}
          groupName={title}
          open={isGuestInviteOpen}
          onOpenChange={setIsGuestInviteOpen}
        />
      )}
      {/* L'écoute est coordonnée pour toute la conversation (un vocal à la fois, enchaînement). */}
      <VoicePlaybackProvider
        messages={messages}
        currentUserId={currentUser.id}
        groupName={conversation.type === "group" ? title : null}
        liveListeners={liveListeners}
        onListeningChange={setListening}
        onListenProgress={reportListenProgress}
        onListened={markListened}
      >
        {/* L'écoute en plein écran pilote les mêmes lecteurs (accusés, vitesse, enchaînement). */}
        <ImmersivePlayerProvider>
          {/* Répondre à un message ou à un passage d'un vocal : partagé par la liste et la saisie. */}
          <ReplyProvider
            messages={messages}
            currentUserId={currentUser.id}
            canReply={!restrictions.write || !restrictions.voice}
          >
            {/* Talkie-walkie : maintenir le micro, c'est parler en direct à ceux qui sont là. */}
            <TalkieProvider socket={socket} currentUserId={currentUser.id} onlineUsers={onlineUsers}>
              {/* Écouter ensemble (groupes) : un vocal lancé au même instant pour tous ceux qui sont là. */}
              <TogetherProvider
                enabled={conversation.type === "group"}
                socket={socket}
                currentUser={currentUser}
                messages={messages}
                onlineUsers={onlineUsers}
                onListenProgress={reportListenProgress}
                onListened={markListened}
              >
              {/* « @ » dans la saisie (ou l'édition d'un message) propose ces membres. */}
              <MentionMembersContext value={mentionMembers}>
                {/* Mobile : calé sur la zone visible, en-tête et saisie restent à l'écran même clavier ouvert.
                    Grand écran : remplit le panneau à côté de la barre latérale.
                    Les fichiers peuvent être déposés n'importe où dans la conversation. */}
                <FileDropZone
                  // Déposer un fichier, c'est écrire : sans ce droit, rien n'est ajouté.
                  onDropFiles={restrictions.write ? () => {} : attachments.addFiles}
                  className="group/room fixed inset-x-0 top-(--viewport-offset-top) flex h-(--viewport-height) w-full flex-col overflow-hidden bg-background md:relative md:inset-auto md:h-full md:flex-1"
                >
                  <ChatHeader
                    {...audience}
                    title={title}
                    connectionStatus={connectionStatus}
                    actions={
                      <>
                        {/* En groupe : toute la conversation d'une traite, chaque voix annoncée. */}
                        <PodcastButton />
                        {/* En groupe : poser une question vocale à tous (tour de table). */}
                        {conversation.type === "group" && (
                          <StartRoundTableButton
                            voiceRestriction={restrictions.voice}
                            writeRestriction={restrictions.write}
                            disabled={connectionStatus !== "connected"}
                            onStart={(question) =>
                              "text" in question
                                ? sendMessage("", [], { roundTable: { question: question.text } })
                                : sendMessage("", [question.attachment], { roundTable: { question: null } })
                            }
                          />
                        )}
                        {/* Un point rapide : l'appel se termine tout seul à l'heure choisie. */}
                        <FlashCallButton
                          disabled={connectionStatus !== "connected"}
                          restriction={restrictionNotice(rights, "call")}
                        />
                        <LiveButton
                          disabled={connectionStatus !== "connected"}
                          restriction={restrictionNotice(rights, "call")}
                        />
                        {/* Entre amis : bloquer ou débloquer d'un geste, sans quitter la conversation. */}
                        {conversation.type === "direct" && (
                          <BlockPersonButton
                            name={title}
                            isBlocked={isBlockedByMe}
                            onSetBlocked={(blocked) => void setBlocked(conversation.userId, blocked)}
                          />
                        )}
                      </>
                    }
                  />
                  {/* Mode podcast : on choisit dans la conversation le vocal par lequel commencer. */}
                  <PodcastStartBanner />
                  <ConnectionBanner status={connectionStatus} />
                  {blockError && (
                    <div
                      role="alert"
                      className="flex shrink-0 items-center justify-center gap-3 border-b bg-destructive/10 px-4 py-1.5 text-xs font-medium text-destructive"
                    >
                      {blockError}
                      <button type="button" onClick={() => setBlockError(null)} className="underline underline-offset-2">
                        OK
                      </button>
                    </div>
                  )}
                  {conversation.type === "group" && (
                    <ScheduledCallBanner
                      groupId={conversation.groupId}
                      scheduledCall={conversationInfo?.scheduledCall ?? null}
                      // Son auteur, ou un modérateur (propriétaire, administrateurs) : le serveur revérifie.
                      canCancel={rights.moderate || conversationInfo?.scheduledCall?.by?.id === currentUser.id}
                    />
                  )}
                  <LiveBanner />

                  {/* Zone des messages : mini-lecteur et mini-direct flottent à l'intérieur,
                      sans couvrir l'en-tête ni l'orbe. */}
                  <div className="relative flex min-h-0 flex-1 flex-col">
                    <MessageActionsProvider
                      value={{
                        currentUserId: currentUser.id,
                        receipts,
                        canModerate: rights.moderate,
                        edit: editMessage,
                        unsend: unsendMessage,
                        removeAttachment,
                        moderate: deleteMessage,
                        openViewOnce,
                        revealedTexts,
                        react: toggleReaction,
                        canReact: !isCutOff(rights),
                        answerRoundTable,
                        voiceRestriction: restrictions.voice,
                        writeRestriction: restrictions.write,
                      }}
                    >
                      <MessageList
                        messages={messages}
                        isHistoryLoaded={isHistoryLoaded}
                        currentUserId={currentUser.id}
                        isDirect={isDirect}
                        activeUsers={activeUsers}
                        receipts={receipts}
                        unreadCount={unreadCount}
                        latestIncomingSeq={latestIncomingSeq}
                        onRead={markAsRead}
                        onRetry={retryMessage}
                        onReact={toggleReaction}
                      />
                    </MessageActionsProvider>
                    <FloatingPlayer />
                    <CallMini />
                    {/* L'écoute ensemble se pose sur les messages ; la saisie reste à portée. */}
                    <TogetherStage />
                  </div>

                  {/* Envoi programmé : le serveur garde le message (en mémoire) jusqu'à son heure. */}
                  <ScheduleProvider socket={socket}>
                    <ChatComposer
                      draftKey={key}
                      onSend={sendMessage}
                      onExtendVoice={extendVoice}
                      onTyping={notifyTyping}
                      onRecordingChange={setRecording}
                      attachments={attachments}
                      restrictions={restrictions}
                      restrictedAction={restrictedAction}
                    />
                  </ScheduleProvider>

                  {/* La scène de l'appel recouvre toute la conversation quand elle est ouverte. */}
                  <CallStage />

                  {conversation.type === "group" && (
                    <GroupInfoDialog
                      groupId={conversation.groupId}
                      currentUserId={currentUser.id}
                      open={isGroupInfoOpen}
                      onOpenChange={setIsGroupInfoOpen}
                      // Plus membre : la conversation se ferme, on revient à l'accueil.
                      onLeft={() => router.push(ROUTES.home)}
                    />
                  )}
                </FileDropZone>
              </MentionMembersContext>
              </TogetherProvider>
            </TalkieProvider>
          </ReplyProvider>
        </ImmersivePlayerProvider>
      </VoicePlaybackProvider>
    </CallProvider>
  )
}
