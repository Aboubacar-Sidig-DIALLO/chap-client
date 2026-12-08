"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { CollapseOnExit } from "@/components/motion/collapse-on-exit"
import { AnimateIcon } from "@animate-ui/react/icons"
import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { ScrollFade } from "@animate-ui/react/primitives/effects/scroll-fade"
import {
  blur,
  ReducedMotionConfig,
  scale,
  spring,
  transition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { ArrowDown02 } from "@/components/animate-ui/icons/hugeicons/arrow-down-02"
import { Mic } from "@/components/animate-ui/icons/hugeicons/mic"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { Button } from "@/components/ui/button"
import { MessageGroup } from "@/components/ui/message"
import { CallLogEntry } from "@/features/call/components/call-log-entry"
import { LiveTalkBubble } from "@/features/talkie/components/live-talk-bubble"
import { useTalkie } from "@/features/talkie/components/talkie-provider"
import { useTogether } from "@/features/together/components/together-provider"
import { cn } from "@/lib/utils"
import { usePageVisible } from "../hooks/use-page-visible"
import { useStickToBottom } from "../hooks/use-stick-to-bottom"
import type { ReactionEmoji } from "../lib/config"
import { formatDayLabel } from "../lib/format"
import { groupMessages } from "../lib/group-messages"
import type { ActiveUser, ChatMessage, ReadReceipt } from "../types"
import { ChatMessageGroup } from "./chat-message-group"
import { ImportantMark } from "./important-flag"
import { TypingIndicator } from "./typing-indicator"
import { useVoicePlayback } from "./voice-playback"
import { UnreadBadge } from "./unread-badge"

interface MessageListProps {
  messages: ChatMessage[]
  /** `false` tant que le premier historique n'est pas arrivé. */
  isHistoryLoaded: boolean
  currentUserId: string
  /** Conversation à deux : on sait qui écrit, ni nom ni avatar sur les messages reçus. */
  isDirect: boolean
  activeUsers: ActiveUser[]
  receipts: ReadReceipt[]
  unreadCount: number
  /** `seq` du dernier message reçu d'un autre participant. */
  latestIncomingSeq: number
  /** Appelé quand les messages jusqu'à `seq` sont visibles à l'écran. */
  onRead: (seq: number) => void
  onRetry: (messageId: string) => void
  onReact: (message: ChatMessage, emoji: ReactionEmoji) => void
}

export function MessageList({
  messages,
  isHistoryLoaded,
  currentUserId,
  isDirect,
  activeUsers,
  receipts,
  unreadCount,
  latestIncomingSeq,
  onRead,
  onRetry,
  onReact,
}: MessageListProps) {
  // Des vocaux attendent et rien ne joue : un appui suffit à tous les écouter.
  // Pendant l'écoute ensemble, le raccourci reste au premier plan (au-dessus de la scène).
  const playback = useVoicePlayback()
  const together = useTogether()
  const isTogetherListening = together !== null && together.listening !== null && together.isJoined
  const showListenAll = playback.unheardCount > 0 && playback.nowPlaying === null

  // Celui qui parle en direct a sa bulle « en direct » : pas de « enregistre un vocal… » en plus.
  const { incoming: liveTalk } = useTalkie()
  const otherActivity = liveTalk
    ? activeUsers.filter((item) => item.user.id !== liveTalk.user.id)
    : activeUsers
  const sections = groupMessages(messages)
  const lastMessage = messages[messages.length - 1]
  // Les traces de direct n'ont pas d'accusé de lecture : on les écarte.
  const lastOwnMessageId = messages.findLast(
    (message) => message.author.id === currentUserId && !message.call
  )?.id
  const latestCallId = messages.findLast((message) => message.call)?.id

  // Les messages de l'historique s'affichent tels quels ; seuls ceux qui
  // arrivent ensuite entrent en scène (état dérivé pendant le rendu).
  const [historyIds, setHistoryIds] = useState<ReadonlySet<string> | null>(null)
  if (historyIds === null && isHistoryLoaded) {
    setHistoryIds(new Set(messages.map((message) => message.id)))
  }

  const { containerRef, contentRef, isAtBottom, scrollToBottom, handleScroll } =
    useStickToBottom<HTMLDivElement>({
      isReady: isHistoryLoaded,
      trigger: `${lastMessage?.id}:${otherActivity.length}:${liveTalk?.id}`,
      force: lastMessage?.author.id === currentUserId,
    })

  // Un message est lu quand il est réellement à l'écran : onglet affiché et
  // liste en bas (pas pendant la lecture de l'historique).
  const isPageVisible = usePageVisible()
  const isReading = isPageVisible && isAtBottom

  useEffect(() => {
    if (isReading && latestIncomingSeq > 0) onRead(latestIncomingSeq)
  }, [isReading, latestIncomingSeq, onRead])

  const rise = useTempoTransition(spring.entrance)
  const fade = useTempoTransition(transition.fade)
  const swap = useTempoTransition(transition.swap)

  return (
    <ReducedMotionConfig>
      <div className="relative min-h-0 flex-1">
        {/* Les bords s'estompent là où il reste des messages ; à la souris, une barre fine au survol. */}
        <ScrollFade asChild size={40} shrink={0} blur={0}>
          <div
            ref={containerRef}
            onScroll={handleScroll}
            role="log"
            aria-label="Messages"
            aria-live="polite"
            aria-hidden={isTogetherListening || undefined}
            // La pastille « Écouter » ne cache pas le dernier vocal, même haussée au-dessus de l'orbe
            // (plus grand en mode simplifié : il déborde davantage).
            className={cn(
              "scrollbar-subtle h-full overflow-y-auto overscroll-contain px-3 pt-4 pb-16 simple:pb-20 sm:px-4 sm:pt-6 md:px-(--reading-gutter)",
              showListenAll && "group-has-data-orb-floating/room:pb-28 simple:group-has-data-orb-floating/room:pb-32",
              // Scène d'écoute : les messages sont masqués (fond opaque) — plus de scroll parasite.
              isTogetherListening && "pointer-events-none overflow-hidden"
            )}
          >
            {/* Peu de messages : ils se posent en bas, près de la saisie, comme dans une messagerie. */}
            <div ref={contentRef} className="flex min-h-full flex-col justify-end">
              {messages.length === 0 ? (
                isHistoryLoaded && <EmptyState />
              ) : (
                <div className="flex flex-col gap-6">
                  <AnimatePresence initial={false}>
                  {sections.map((section) => (
                    <CollapseOnExit key={section.date}>
                    <section className="flex flex-col gap-4">
                      <DaySeparator date={section.date} />

                      <MessageGroup className="gap-4">
                        {/* Une suite de messages entièrement retirée se replie, sans à-coup. */}
                        <AnimatePresence initial={false}>
                        {section.runs.map((run) => {
                          const first = run.messages[0]

                          // Une trace de direct est toujours seule dans sa suite.
                          if (first.call) {
                            return (
                              <CollapseOnExit key={first.id}>
                              <CallLogEntry
                                call={first.call}
                                currentUserId={currentUserId}
                                animateIn={historyIds !== null && !historyIds.has(first.id)}
                                isLatest={first.id === latestCallId}
                              />
                              </CollapseOnExit>
                            )
                          }

                          return (
                            <CollapseOnExit key={first.id}>
                            <ChatMessageGroup
                              run={run}
                              isOwn={run.author.id === currentUserId}
                              showAuthor={!isDirect}
                              receipts={receipts}
                              historyIds={historyIds}
                              showReceiptLabel={
                                run.messages[run.messages.length - 1].id === lastOwnMessageId
                              }
                              currentUserId={currentUserId}
                              onRetry={onRetry}
                              onReact={onReact}
                            />
                            </CollapseOnExit>
                          )
                        })}
                        </AnimatePresence>
                      </MessageGroup>
                    </section>
                    </CollapseOnExit>
                  ))}
                  </AnimatePresence>
                </div>
              )}

              <AnimatePresence initial={false}>
                {liveTalk && (
                  <motion.div
                    key={`live-${liveTalk.id}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0, transition: { ...rise, opacity: fade } }}
                    exit={{ opacity: 0, transition: fade }}
                    className="mt-4"
                  >
                    <LiveTalkBubble showAuthor={!isDirect} />
                  </motion.div>
                )}
                {otherActivity.length > 0 && (
                  <motion.div
                    key="typing"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0, transition: { ...rise, opacity: fade } }}
                    exit={{ opacity: 0, transition: fade }}
                    className="mt-4"
                  >
                    <TypingIndicator activeUsers={otherActivity} showAuthor={!isDirect} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </ScrollFade>

        {/* Raccourcis du bas : écouter les vocaux en attente, revenir aux derniers messages.
            Ils apparaissent sur place (`scale.action` + `blur.icon`) et se décalent en douceur ;
            quand l'orbe (ou « Le dire plutôt ? ») flotte au-dessus du compositeur, ils montent
            pour lui laisser sa place. */}
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-2 transition-[bottom] duration-300 ease-out group-has-data-orb-floating/room:bottom-12 simple:group-has-data-orb-floating/room:bottom-14 group-has-data-say-it/room:bottom-16 motion-reduce:transition-none",
            // Au-dessus de la scène d'écoute ensemble : messages masqués, raccourci au premier plan.
            isTogetherListening && "z-30"
          )}
        >
          <AnimatePresence mode="popLayout">
            {showListenAll && (
              <motion.div
                key="listen-all"
                layout
                initial={{ opacity: 0, scale: scale.action, filter: blur.icon }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
                exit={{ opacity: 0, scale: scale.action, filter: blur.icon, transition: swap }}
                className="pointer-events-auto"
              >
                <ListenAllButton
                  count={playback.unheardCount}
                  importantCount={playback.unheardImportantCount}
                  onClick={playback.playUnheard}
                />
              </motion.div>
            )}
            {!isAtBottom && !isTogetherListening && (
              <motion.div
                key="jump"
                layout
                initial={{ opacity: 0, scale: scale.action, filter: blur.icon }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
                exit={{ opacity: 0, scale: scale.action, filter: blur.icon, transition: swap }}
                className="pointer-events-auto"
              >
                <AnimateIcon animateOnHover animateOnTap asChild>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label={
                      unreadCount > 0
                        ? `${unreadCount} message${unreadCount > 1 ? "s" : ""} non lu${unreadCount > 1 ? "s" : ""}, aller aux derniers messages`
                        : "Aller aux derniers messages"
                    }
                    onClick={() => scrollToBottom()}
                    className="relative size-10 bg-background shadow-md sm:size-8"
                  >
                    <ArrowDown02 size={18} />
                    <UnreadBadge count={unreadCount} />
                  </Button>
                </AnimateIcon>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </ReducedMotionConfig>
  )
}

/**
 * « Écouter 3 vocaux » : tous les vocaux non écoutés, à la suite, d'un seul appui.
 * Une pastille en verre dépoli, sœur des bulles vocales (même rond de lecture),
 * qui ne rivalise pas avec l'orbe.
 */
interface ListenAllButtonProps {
  count: number
  /** Parmi eux, les vocaux importants : ils passent en premier. */
  importantCount: number
  onClick: () => void
}

function ListenAllButton({ count, importantCount, onClick }: ListenAllButtonProps) {
  const label = count === 1 ? "Écouter le vocal" : `Écouter ${count} vocaux`
  const importantNote =
    importantCount === 0
      ? ""
      : importantCount === count
        ? `, ${count === 1 ? "important" : "tous importants"}`
        : `, dont ${importantCount} important${importantCount > 1 ? "s" : ""} en premier`

  return (
    <AnimateIcon animateOnHover animateOnTap asChild>
      <Button
        type="button"
        variant="outline"
        onClick={onClick}
        aria-label={
          (count === 1
            ? "Écouter le vocal non écouté"
            : `Écouter les ${count} vocaux non écoutés à la suite`) + importantNote
        }
        className="h-10 gap-2 rounded-full border-read/25 bg-background/80 pr-4 pl-1.5 shadow-lg shadow-black/10 backdrop-blur-md hover:border-read/40 hover:bg-background/90 sm:h-9 dark:bg-background/70 dark:hover:bg-background/85"
      >
        <span className="grid size-7 place-items-center rounded-full bg-read text-white shadow-sm shadow-read/40 sm:size-6">
          <Play size={12} fill="currentColor" className="translate-x-px" />
        </span>
        <span className="text-sm font-medium tabular-nums">{label}</span>
        {importantCount > 0 && (
          <span
            aria-hidden
            className="-mr-1.5 inline-flex items-center gap-0.5 rounded-full bg-priority py-0.5 pr-1.5 pl-1 text-[11px] leading-none font-semibold text-priority-foreground tabular-nums"
          >
            <ImportantMark size={10} />
            {importantCount}
          </span>
        )}
      </Button>
    </AnimateIcon>
  )
}

function DaySeparator({ date }: { date: string }) {
  return (
    <div className="sticky top-0 z-10 flex justify-center">
      <time
        dateTime={date}
        suppressHydrationWarning
        className="rounded-full border bg-background/90 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur"
      >
        {formatDayLabel(date)}
      </time>
    </div>
  )
}

/** Conversation vide : entrée en fondu, le micro invite à parler, et l'on rappelle que rien ne dure. */
function EmptyState() {
  return (
    <Effect
      fade
      blur={{ initialBlur: 2 }}
      slide={{ offset: 8 }}
      className="flex flex-1 flex-col items-center justify-center gap-3 text-center"
    >
      <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Mic size={26} animate="wiggle" animateOnHover="wiggle" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium">Rien pour l&apos;instant</p>
        <p className="text-sm text-balance text-muted-foreground">
          Maintenez l&apos;orbe en bas pour envoyer le premier vocal.
          <br />
          Les messages disparaissent une heure après avoir été vus.
        </p>
      </div>
    </Effect>
  )
}
