"use client"

import { useEffect, useState } from "react"
import {
  Alert02Icon,
  CallRinging01Icon,
  HandIcon,
  HourglassIcon,
  ArrowShrink02Icon,
  Mic01Icon,
  MicOff01Icon,
  Mic02Icon,
  UserAdd01Icon,
  UserStar01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import {
  blur,
  ReducedMotionConfig,
  spring,
  transition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { Button, buttonVariants } from "@/components/ui/button"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { cn } from "@/lib/utils"
import { Spinner } from "@/components/ui/spinner"
import { useElapsed } from "../hooks/use-elapsed"
import { AddToCallDialog } from "./add-to-call-dialog"
import { DirectCallView } from "./direct-call-view"
import { FlashCountdown } from "./flash-countdown"
import { FloorBar } from "./floor-bar"
import type { CallNotice } from "../lib/call-session"
import type { ChatUser } from "@/features/chat/types"
import {
  callAuthorityOf,
  canModerateCall,
  canOverrule,
  getLiveSince,
  getOrbSize,
  floorStatusOf,
  getParticipantStream,
  isRinging,
  managesCall,
  orderParticipants,
  roleInCall,
} from "../lib/participants"
import { CallControls } from "./call-controls"
import { useCall } from "./call-provider"
import { LiveDot } from "./live-dot"
import { ParticipantOrb } from "./participant-orb"

/** Le temps de lire l'annonce de la scène (« Léa a coupé votre micro »). */
const NOTICE_DURATION_MS = 4000

/**
 * La scène de l'appel, par-dessus la conversation : les participants en orbes
 * vocaux (ou bulles vidéo), une lueur couleur « voix », et les commandes.
 * Propriétaire et administrateurs y gèrent le direct : micros, participants.
 * Réduite, elle laisse place au mini-appel flottant.
 */
export function CallStage() {
  const { call, isDirect, title, isInCall, isExpanded, setIsExpanded } = useCall()
  const rise = useTempoTransition(spring.dialog)
  const fade = useTempoTransition(transition.fade)
  const isOpen = isInCall && isExpanded

  return (
    <ReducedMotionConfig>
      <AnimatePresence>
        {isOpen && (
          <motion.section
            key="call-stage"
            aria-label={isDirect ? `Appel avec ${title}` : `Direct · ${title}`}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0, transition: { ...rise, opacity: fade } }}
            exit={{ opacity: 0, y: 24, transition: fade }}
            className="absolute inset-0 z-40 flex flex-col bg-background bg-[radial-gradient(120%_60%_at_50%_0%,color-mix(in_oklch,var(--voice)_16%,transparent),transparent_70%)] px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            <StageHeader onMinimize={() => setIsExpanded(false)} />
            <StageNotice />
            {/* Appel éclair : son minuteur, en grand, au cœur de la scène. */}
            {call.flash && call.status === "joined" && <FlashCountdown flash={call.flash} />}

            {/* À deux : la vidéo prend toute la place ; à plusieurs : la grille. */}
            <div
              className={cn(
                "flex min-h-0 flex-1 items-center justify-center overflow-y-auto",
                isDirect && call.participants.length <= 2 ? "py-4" : "py-8"
              )}
            >
              {call.status === "joining" ? (
                <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Spinner size={16} /> {isDirect ? "Connexion…" : "Connexion au direct…"}
                </p>
              ) : isDirect && call.participants.length <= 2 ? (
                <DirectCallView />
              ) : (
                <Participants />
              )}
            </div>

            {/* Tour de parole : groupe seulement (pas sur un appel entre amis élargi). */}
            {!isDirect && <FloorBar />}
            <CallControls />
          </motion.section>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}

function StageHeader({ onMinimize }: { onMinimize: () => void }) {
  const { isDirect, isGuest, canInviteToCall, groupControls, call } = useCall()
  const [isAddOpen, setIsAddOpen] = useState(false)
  // Entre amis décroché, hôte d’un appel à plusieurs, ou modérateurs de groupe.
  const canAdd =
    call.status === "joined" &&
    (canInviteToCall ||
      (isDirect && call.participants.length >= 2) ||
      Boolean(groupControls && !isDirect))
  const addMode = canInviteToCall || isDirect ? "direct" : "group"

  return (
    <header className="flex items-center gap-1">
      <div className="mr-2 min-w-0 flex-1">
        {isDirect && call.participants.length <= 2 ? <DirectCallHeading /> : <GroupLiveHeading />}
      </div>
      {canAdd && (
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsAddOpen(true)}
            disabled={call.status !== "joined"}
            className="h-10 text-voice"
          >
            <HugeiconsIcon icon={UserAdd01Icon} size={18} strokeWidth={1.8} data-icon="inline-start" />
            Ajouter
          </Button>
          <AddToCallDialog
            mode={addMode}
            groupId={groupControls?.groupId}
            open={isAddOpen}
            onOpenChange={setIsAddOpen}
            onInviteGuest={groupControls?.onInviteGuest}
          />
        </>
      )}
      {!isDirect && <MicrophonesMenu />}
      {/* Un invité n'a pas de conversation à laquelle revenir : l'appel est tout ce qu'il voit. */}
      {!isGuest && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={isDirect ? "Réduire l'appel et revenir à la conversation" : "Réduire le direct et revenir à la conversation"}
          onClick={onMinimize}
          className="size-10"
        >
          <HugeiconsIcon icon={ArrowShrink02Icon} size={20} strokeWidth={1.8} />
        </Button>
      )}
    </header>
  )
}

/**
 * Qui gère le direct (propriétaire, administrateur, ou hôte en leur absence) :
 * la parole. Tous les micros qu'il a la main sur, d'un geste (couper les
 * bloque, réactiver les rouvre — sauf ceux coupés de plus haut), et le tour
 * de parole : une seule personne parle à la fois.
 */
function MicrophonesMenu() {
  const { call, session, currentUserId } = useCall()
  const myRole = callAuthorityOf(call.participants, currentUserId)
  if (!managesCall(myRole)) return null

  const managed = call.participants.filter((participant) => canModerateCall(myRole, participant.role))
  const mayLift = (author: ChatUser) => canOverrule(myRole, roleInCall(call.participants, author))

  const canMute = managed.some((participant) => !participant.micLockedBy)
  const canUnmute = managed.some((participant) => participant.micLockedBy && mayLift(participant.micLockedBy))
  // La parole organisée par plus haut que soi ne se libère pas.
  const canToggleFloor = !call.floor || mayLift(call.floor.enabledBy)

  return (
    <Menu>
      <MenuTrigger
        aria-label="Gérer la parole dans le direct"
        title="Gérer la parole"
        disabled={call.status !== "joined"}
        className={buttonVariants({ variant: "ghost", size: "icon", className: "size-10 data-popup-open:bg-muted" })}
      >
        <HugeiconsIcon icon={Mic02Icon} size={20} strokeWidth={1.8} />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onClick={() => void session.muteAll()} disabled={!canMute}>
          <HugeiconsIcon icon={MicOff01Icon} strokeWidth={2} />
          Couper tous les micros
        </MenuItem>
        <MenuItem onClick={() => void session.unmuteAll()} disabled={!canUnmute}>
          <HugeiconsIcon icon={Mic01Icon} strokeWidth={2} />
          Réactiver tous les micros
        </MenuItem>
        <MenuSeparator />
        {/* Une seule personne parle à la fois ; la parole passe dans l'ordre des demandes. */}
        <MenuItem onClick={() => void session.setFloorMode(!call.floor)} disabled={!canToggleFloor}>
          <HugeiconsIcon icon={HandIcon} strokeWidth={2} />
          {call.floor ? "Libérer la parole" : "Organiser la parole"}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

/**
 * Appel entre amis : son nom, puis « Ça sonne… » jusqu'à la réponse, et le
 * temps écoulé. Appel éclair : le minuteur est en grand sur la scène, l'en-tête
 * ne le répète pas.
 */
function DirectCallHeading() {
  const { call, title } = useCall()
  const elapsed = useElapsed(call.flash ? null : getLiveSince(call.participants, true))
  const status = isRinging(call.participants, true) ? "Ça sonne…" : call.flash ? "Appel éclair" : elapsed

  return (
    <>
      <h2 className="truncate text-base font-semibold">{title}</h2>
      <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
        <LiveDot /> {status ?? "Appel"}
      </p>
    </>
  )
}

/** Direct de groupe : le groupe, combien y sont, et depuis quand (direct éclair : le minuteur est sur la scène). */
function GroupLiveHeading() {
  const { call, title, isGuest } = useCall()
  const elapsed = useElapsed(call.flash ? null : getLiveSince(call.participants, false))
  const count = call.participants.length

  return (
    <>
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <LiveDot /> {call.flash ? "Direct éclair" : "Direct"}
        <span className="truncate font-normal text-muted-foreground">· {title}</span>
      </h2>
      <p className="text-xs text-muted-foreground tabular-nums">
        {count} {count > 1 ? "personnes" : "personne"}
        {elapsed && ` · ${elapsed}`}
        {isGuest && " · vous êtes invité"}
      </p>
    </>
  )
}

/**
 * Ce qui vient de se passer, en haut de la scène (« Léa a coupé votre
 * micro ») : lu par les lecteurs d'écran, il s'efface de lui-même.
 */
const NOTICE_ICONS: Record<CallNotice["tone"], typeof MicOff01Icon> = {
  muted: MicOff01Icon,
  unmuted: Mic01Icon,
  ringing: CallRinging01Icon,
  floor: HandIcon,
  host: UserStar01Icon,
  ending: HourglassIcon,
  error: Alert02Icon,
}

function StageNotice() {
  const { call, session } = useCall()
  const swap = useTempoTransition(transition.swap)

  useEffect(() => {
    if (!call.notice) return
    const timer = setTimeout(session.dismissNotice, NOTICE_DURATION_MS)
    return () => clearTimeout(timer)
  }, [call.notice, session])

  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)] z-10 flex justify-center px-4">
      <AnimatePresence>
        {call.notice && (
          <motion.p
            key={call.notice.text}
            initial={{ opacity: 0, y: -6, filter: blur.icon }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: swap }}
            exit={{ opacity: 0, y: -6, filter: blur.icon, transition: swap }}
            className="flex items-center gap-2 rounded-full border bg-background/90 px-3.5 py-2 text-sm shadow-md backdrop-blur"
          >
            <HugeiconsIcon
              icon={NOTICE_ICONS[call.notice.tone]}
              size={15}
              strokeWidth={2}
              aria-hidden
              className={
                call.notice.tone === "error"
                  ? "text-destructive"
                  : call.notice.tone === "ending"
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground"
              }
            />
            {call.notice.text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

function Participants() {
  const { call, session, isDirect, currentUserId } = useCall()
  const participants = orderParticipants(call.participants, call.selfId)
  const myRole = callAuthorityOf(participants, currentUserId)
  const size = getOrbSize(participants.length)
  const pop = useTempoTransition(spring.pop)
  const move = useTempoTransition(spring.reflow)

  return (
    <ul className="flex max-w-xl flex-wrap items-start justify-center gap-x-10 gap-y-12">
      <AnimatePresence initial={false}>
        {participants.map((participant) => (
          <motion.li
            key={participant.peerId}
            // Un arrivant éclot, les autres se réarrangent autour de lui.
            layout
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1, transition: pop }}
            exit={{ opacity: 0, scale: 0.8, transition: pop }}
            transition={move}
          >
            <ParticipantOrb
              participant={participant}
              isSelf={participant.peerId === call.selfId}
              stream={getParticipantStream(call, participant.peerId)}
              getLevel={session.levelReader(participant.peerId)}
              reactions={call.reactions.filter((item) => item.peerId === participant.peerId)}
              size={size}
              isNetworkWeak={
                participant.peerId === call.selfId ? call.isOwnNetworkWeak : call.weakPeerIds.has(participant.peerId)
              }
              floorStatus={floorStatusOf(call, participant.user.id)}
              moderation={
                !isDirect && participant.peerId !== call.selfId && canModerateCall(myRole, participant.role)
                  ? {
                      onMute: () => session.muteParticipant(participant.peerId),
                      // Coupé de plus haut que soi : on ne le réactive pas.
                      onUnmute:
                        participant.micLockedBy &&
                        !canOverrule(myRole, roleInCall(participants, participant.micLockedBy))
                          ? undefined
                          : () => session.unmuteParticipant(participant.peerId),
                      onRemove: () => session.removeParticipant(participant.peerId),
                      onRevokeFloor: () => void session.revokeFloor(),
                    }
                  : undefined
              }
              isManagingHost={participant.role === "host" && callAuthorityOf(participants, participant.user.id) === "host"}
            />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}
