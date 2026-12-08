"use client"

import {
  ArrowExpand01Icon,
  CallEnd01Icon,
  HeadphonesIcon,
  LockIcon,
  Mic01Icon,
  MicOff01Icon,
  VolumeHighIcon,
  VolumeLowIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Float } from "@/components/float"
import { Button } from "@/components/ui/button"
import { VoiceHalo } from "@/features/chat/components/voice-halo"
import { getInitials } from "@/features/chat/lib/format"
import { useCallAudioFocus } from "../hooks/use-call-audio-focus"
import { useElapsed } from "../hooks/use-elapsed"
import type { CallSession, CallSnapshot } from "../lib/call-session"
import { getLiveSince, isRinging, micRestriction, orderParticipants } from "../lib/participants"
import { useCall } from "./call-provider"
import { FlashTimer } from "./flash-timer"
import { LiveDot } from "./live-dot"

const MAX_ORBS = 3

/**
 * Mini-direct (Hairline UI `Float`) : la scène réduite, pour écrire pendant
 * qu'on parle. Les orbes continuent de vibrer avec les voix ; on le lance vers
 * un coin ou on le range contre un bord.
 */
export function CallMini() {
  const { call, session, isDirect, title, currentUserId, isInCall, isExpanded, setIsExpanded } = useCall()
  const fade = useTempoTransition(transition.fade)

  return (
    // Fondu d'opacité seulement : une transformation fausserait la position de `Float`.
    <AnimatePresence>
      {isInCall && !isExpanded && (
        <motion.div
          key="call-mini"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: fade }}
          exit={{ opacity: 0, transition: fade }}
        >
          <Float
            scope="container"
            defaultCorner="top-left"
            margin={12}
            storageKey="chat:call-mini"
            label={isDirect ? "Appel en cours" : "Direct en cours"}
            live={call.status === "joined"}
            edgePeek={<LiveDot className="size-2.5" />}
          >
            <CallMiniCard
              call={call}
              session={session}
              title={title}
              isDirect={isDirect}
              currentUserId={currentUserId}
              onOpen={() => setIsExpanded(true)}
            />
          </Float>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface CallMiniCardProps {
  call: CallSnapshot
  session: CallSession
  /** Nom de l'ami ou du groupe. */
  title: string
  isDirect: boolean
  currentUserId: string
  /** Ouvre la scène (et, hors de la conversation, y ramène). */
  onOpen: () => void
  /** Hors de la conversation : on dit aussi où a lieu le direct. */
  showGroupName?: boolean
}

/** Le mini-direct : qui parle, depuis quand, micro, haut-parleur et raccrocher à portée de doigt. */
export function CallMiniCard({
  call,
  session,
  title,
  isDirect,
  currentUserId,
  onOpen,
  showGroupName = false,
}: CallMiniCardProps) {
  const restriction = micRestriction(call, currentUserId)
  const elapsed = useElapsed(call.flash ? null : getLiveSince(call.participants, isDirect))
  const isCallRinging = isRinging(call.participants, isDirect)
  const status = call.status === "joining" ? "Connexion…" : isCallRinging ? "Ça sonne…" : elapsed
  const noun = isDirect ? "l'appel" : "le direct"
  const name = isDirect || showGroupName ? title : "Direct"
  const participants = orderParticipants(call.participants, call.selfId)
  // Un vocal joue en plein appel : l'appel est baissé, on le dit.
  const { isDucked } = useCallAudioFocus()
  const hiddenCount = participants.length - MAX_ORBS

  return (
    <div className="flex items-center gap-2 rounded-full border bg-card/95 p-1.5 pr-2 shadow-xl backdrop-blur-lg">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Ouvrir ${noun}${showGroupName ? ` : ${title}` : ""}`}
        className="flex items-center gap-2 rounded-full pr-1 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <span aria-hidden className="flex -space-x-2 py-1 pl-1">
          {participants.slice(0, MAX_ORBS).map((participant) => (
            <VoiceHalo
              key={participant.peerId}
              size={30}
              tone={participant.audio ? "voice" : "muted"}
              getLevel={participant.audio ? session.levelReader(participant.peerId) : undefined}
              className="rounded-full ring-2 ring-card"
            >
              <span className="text-[11px] font-semibold">{getInitials(participant.user.name)}</span>
            </VoiceHalo>
          ))}
          {hiddenCount > 0 && (
            <span className="relative grid size-7.5 place-items-center rounded-full bg-muted text-[11px] font-medium ring-2 ring-card">
              +{hiddenCount}
            </span>
          )}
        </span>
        <span className="text-left leading-tight">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <LiveDot /> <span className="max-w-32 truncate">{name}</span>
          </span>
          {isDucked ? (
            <VoiceOverCallStatus isDirect={isDirect} />
          ) : call.flash && !isCallRinging ? (
            // Appel éclair : le temps restant, toujours sous les yeux, même réduit.
            <FlashTimer flash={call.flash} variant="inline" className="text-xs" />
          ) : (
            <span className="block text-xs text-muted-foreground tabular-nums">{status}</span>
          )}
        </span>
      </button>

      <Button
        variant="ghost"
        size="icon-sm"
        role="switch"
        aria-checked={!call.isMuted}
        aria-label={restriction ? restriction.explanation : "Micro"}
        title={restriction?.explanation}
        disabled={call.status !== "joined" || restriction !== null}
        onClick={session.toggleMute}
        // Bloqué par le propriétaire ou un administrateur : un cadenas, toujours lisible.
        className={call.isMuted ? "size-9 text-destructive disabled:opacity-100" : "size-9"}
      >
        <HugeiconsIcon icon={restriction ? LockIcon : call.isMuted ? MicOff01Icon : Mic01Icon} size={18} strokeWidth={1.8} />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        role="switch"
        aria-checked={call.isSpeakerOn}
        aria-label="Haut-parleur"
        title={call.isSpeakerOn ? "Passer à l'écouteur" : "Activer le haut-parleur"}
        disabled={call.status !== "joined"}
        onClick={session.toggleSpeaker}
        className={call.isSpeakerOn ? "size-9 text-voice" : "size-9"}
      >
        <HugeiconsIcon icon={call.isSpeakerOn ? VolumeHighIcon : VolumeLowIcon} size={18} strokeWidth={1.8} />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Ouvrir ${noun} en grand`}
        onClick={onOpen}
        className="hidden size-9 sm:grid"
      >
        <HugeiconsIcon icon={ArrowExpand01Icon} size={18} strokeWidth={1.8} />
      </Button>
      <Button
        size="icon-sm"
        aria-label={isDirect ? "Raccrocher" : "Quitter le direct"}
        onClick={session.leave}
        className="size-9 bg-destructive text-white hover:bg-destructive/90"
      >
        <HugeiconsIcon icon={CallEnd01Icon} size={18} strokeWidth={1.8} />
      </Button>
    </div>
  )
}

/**
 * « Vocal en cours · appel baissé » : on comprend d'un coup d'œil pourquoi
 * l'appel s'entend moins fort, et que les autres n'entendent pas le vocal.
 */
function VoiceOverCallStatus({ isDirect }: { isDirect: boolean }) {
  const noun = isDirect ? "appel" : "direct"
  const fade = useTempoTransition(transition.fade)

  return (
    <motion.span
      role="status"
      title={`Le vocal joue pour vous seul ; le ${noun} reprend son volume à la fin`}
      initial={{ opacity: 0, y: 2 }}
      animate={{ opacity: 1, y: 0, transition: fade }}
      className="flex items-center gap-1 text-xs text-voice"
    >
      <HugeiconsIcon icon={HeadphonesIcon} size={12} strokeWidth={2} aria-hidden />
      Vocal en cours · {noun} baissé
    </motion.span>
  )
}
