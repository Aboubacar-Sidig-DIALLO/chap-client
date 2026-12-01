"use client"

import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  HandIcon,
  Mic01Icon,
  MicOff01Icon,
  UserMultipleIcon,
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
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { VoiceHalo } from "@/features/chat/components/voice-halo"
import { getInitials } from "@/features/chat/lib/format"
import { cn } from "@/lib/utils"
import { callAuthorityOf, canModerateCall, floorStatusOf, managesCall } from "../lib/participants"
import type { CallFloor, CallParticipant } from "../types"
import { useCall } from "./call-provider"

/**
 * Le tour de parole, juste au-dessus des commandes : qui a la parole, combien
 * attendent, et ce que vous pouvez faire — la demander (main levée), retirer
 * votre demande, ou la rendre. Le propriétaire et les administrateurs y
 * gèrent aussi la parole : la donner à quelqu'un, la retirer à qui la monopolise.
 */
export function FloorBar() {
  const { call } = useCall()
  const rise = useTempoTransition(spring.entrance)
  const fade = useTempoTransition(transition.fade)

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {call.floor && call.status === "joined" && (
          <motion.div
            key="floor-bar"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { ...rise, opacity: fade } }}
            exit={{ opacity: 0, y: 8, transition: fade }}
            className="mx-auto mb-4 w-full max-w-md"
          >
            <FloorCard floor={call.floor} />
          </motion.div>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}

function FloorCard({ floor }: { floor: CallFloor }) {
  const { call, currentUserId } = useCall()
  const byUserId = new Map(call.participants.map((participant) => [participant.user.id, participant]))
  const speaker = floor.speakerId ? byUserId.get(floor.speakerId) : undefined
  // L'hôte gère la parole, sauf si le propriétaire ou un administrateur est là.
  const myRole = callAuthorityOf(call.participants, currentUserId)
  const isManager = managesCall(myRole)
  const waiting = floor.queue.length
  // Quelqu'un d'autre parle, et l'on a la main sur lui : on peut lui retirer la parole.
  const canRevoke =
    speaker !== undefined && speaker.user.id !== currentUserId && canModerateCall(myRole, speaker.role)

  return (
    <section
      aria-label="Tour de parole"
      className="flex items-center gap-3 rounded-3xl border bg-background/90 p-2 pl-2.5 shadow-sm backdrop-blur"
    >
      <SpeakerAvatar speaker={speaker} />
      <p role="status" aria-live="polite" className="min-w-0 flex-1 text-sm">
        <span className="block truncate font-medium">
          {speaker ? (speaker.user.id === currentUserId ? "Vous avez la parole" : `${speaker.user.name} a la parole`) : "Parole libre"}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {waiting > 0
            ? `${waiting} ${waiting > 1 ? "personnes attendent" : "personne attend"} son tour`
            : speaker
              ? "Personne n'attend"
              : "Demandez la parole pour parler"}
        </span>
      </p>
      {canRevoke && <RevokeFloorButton name={speaker.user.name} />}
      {isManager && <ManageFloor floor={floor} speaker={speaker} canRevoke={canRevoke} />}
      <MyFloorAction />
    </section>
  )
}

/** L'orateur, son orbe qui suit sa voix ; une main, si la parole est libre. */
function SpeakerAvatar({ speaker }: { speaker: CallParticipant | undefined }) {
  const { session } = useCall()
  const swap = useTempoTransition(transition.swap)

  return (
    <span aria-hidden className="relative grid size-10 shrink-0 place-items-center">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={speaker?.peerId ?? "free"}
          initial={{ opacity: 0, scale: 0.8, filter: blur.icon }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
          exit={{ opacity: 0, scale: 0.8, filter: blur.icon, transition: swap }}
          className="grid place-items-center"
        >
          {speaker ? (
            <VoiceHalo
              size={36}
              tone={speaker.audio ? "voice" : "muted"}
              getLevel={speaker.audio ? session.levelReader(speaker.peerId) : undefined}
            >
              <span className="text-xs font-semibold">{getInitials(speaker.user.name)}</span>
            </VoiceHalo>
          ) : (
            <span className="grid size-9 place-items-center rounded-full bg-muted text-muted-foreground">
              <HugeiconsIcon icon={HandIcon} size={18} strokeWidth={1.8} />
            </span>
          )}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/**
 * Propriétaire ou administrateur : retirer la parole à qui la monopolise,
 * d'un geste, sans ouvrir de panneau. Elle passe au premier de la file.
 */
function RevokeFloorButton({ name }: { name: string }) {
  const { session } = useCall()
  const label = `Retirer la parole à ${name}`

  return (
    <button
      type="button"
      onClick={() => void session.revokeFloor()}
      aria-label={label}
      title={label}
      className="press grid size-9 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive outline-none transition-colors hover:bg-destructive/20 focus-visible:ring-[3px] focus-visible:ring-destructive/40"
    >
      <HugeiconsIcon icon={MicOff01Icon} size={17} strokeWidth={2} />
    </button>
  )
}

/** Votre geste : demander la parole, retirer sa demande, ou la rendre. */
function MyFloorAction() {
  const { call, session, currentUserId } = useCall()
  const status = floorStatusOf(call, currentUserId)
  const swap = useTempoTransition(transition.swap)

  const action =
    status?.kind === "speaking"
      ? { key: "release", label: "Terminer", icon: CheckmarkCircle02Icon, onClick: session.releaseFloor, tone: "voice" as const }
      : status?.kind === "waiting"
        ? {
            key: "cancel",
            label: `${status.position}${status.position === 1 ? "er" : "e"} · Annuler`,
            icon: Cancel01Icon,
            onClick: session.cancelFloorRequest,
            tone: "waiting" as const,
          }
        : {
            key: "request",
            label: "Demander",
            icon: HandIcon,
            onClick: session.requestFloor,
            tone: "request" as const,
          }
  // Micro coupé par le propriétaire ou un administrateur : eux seuls donnent la parole.
  const isLocked = action.key === "request" && call.micLockedBy !== null

  return (
    <Button
      size="sm"
      onClick={() => void action.onClick()}
      disabled={isLocked}
      title={
        isLocked
          ? "Votre micro est bloqué : seuls le propriétaire ou un administrateur peuvent vous donner la parole"
          : action.key === "release"
            ? "Rendre la parole : elle passe au suivant"
            : action.key === "cancel"
              ? "Retirer votre demande"
              : "Demander la parole"
      }
      className={cn(
        "h-9 shrink-0 gap-1.5 rounded-full px-3.5",
        action.tone === "voice" && "bg-voice text-voice-foreground hover:bg-voice/90",
        action.tone === "waiting" && "bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 dark:text-amber-200",
        action.tone === "request" && "bg-foreground text-background hover:bg-foreground/90"
      )}
    >
      <ReducedMotionConfig>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={action.key}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, transition: swap }}
            exit={{ opacity: 0, y: -4, transition: swap }}
            className="flex items-center gap-1.5 tabular-nums"
          >
            <HugeiconsIcon icon={action.icon} size={16} strokeWidth={2} aria-hidden />
            {action.label}
          </motion.span>
        </AnimatePresence>
      </ReducedMotionConfig>
    </Button>
  )
}

interface ManageFloorProps {
  floor: CallFloor
  speaker: CallParticipant | undefined
  /** On a la main sur l'orateur : on peut lui retirer la parole. */
  canRevoke: boolean
}

/**
 * Propriétaire et administrateurs : la file dans l'ordre, puis les autres ;
 * donner la parole à qui l'on veut, ou la retirer à l'orateur (pas à plus
 * haut que soi : le serveur le revérifie).
 */
function ManageFloor({ floor, speaker, canRevoke }: ManageFloorProps) {
  const { call, session, currentUserId } = useCall()
  const byUserId = new Map(call.participants.map((participant) => [participant.user.id, participant]))
  const queued = floor.queue.flatMap((userId) => byUserId.get(userId) ?? [])
  const others = call.participants.filter(
    (participant) => participant.user.id !== floor.speakerId && !floor.queue.includes(participant.user.id)
  )

  return (
    <Popover>
      <PopoverTrigger
        aria-label="Gérer la parole"
        title="Gérer la parole"
        className="press grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-popup-open:bg-muted"
      >
        <HugeiconsIcon icon={UserMultipleIcon} size={18} strokeWidth={1.8} />
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="flex w-72 flex-col gap-1 rounded-3xl p-2 shadow-lg">
        {speaker && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-voice/8 px-2 py-1.5">
            <HugeiconsIcon icon={Mic01Icon} size={16} strokeWidth={2} aria-hidden className="shrink-0 text-voice" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {speaker.user.id === currentUserId ? "Vous" : speaker.user.name}
            </span>
            {canRevoke && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void session.revokeFloor()}
                className="h-8 rounded-full px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                Retirer la parole
              </Button>
            )}
          </div>
        )}
        <FloorList title="En attente" participants={queued} numbered onGive={session.giveFloor} currentUserId={currentUserId} />
        <FloorList title="Autres participants" participants={others} onGive={session.giveFloor} currentUserId={currentUserId} />
        {queued.length === 0 && others.length === 0 && (
          <p className="px-2 py-3 text-center text-sm text-muted-foreground">Personne d&apos;autre dans le direct.</p>
        )}
      </PopoverContent>
    </Popover>
  )
}

interface FloorListProps {
  title: string
  participants: CallParticipant[]
  /** File d'attente : chacun avec son rang. */
  numbered?: boolean
  currentUserId: string
  onGive: (peerId: string) => Promise<void>
}

function FloorList({ title, participants, numbered = false, currentUserId, onGive }: FloorListProps) {
  if (participants.length === 0) return null

  return (
    <section aria-label={title} className="flex flex-col">
      <h3 className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">{title}</h3>
      <ul className="flex flex-col">
        {participants.map((participant, index) => (
          <li key={participant.peerId} className="flex min-h-11 items-center gap-2.5 rounded-2xl px-2 hover:bg-muted/60">
            {numbered && (
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-amber-500/15 text-[11px] font-semibold text-amber-800 tabular-nums dark:text-amber-200">
                {index + 1}
              </span>
            )}
            <UserAvatar
              user={{ id: participant.user.id, name: participant.user.name, avatarUrl: participant.user.avatarUrl }}
              size="sm"
            />
            <span className="min-w-0 flex-1 truncate text-sm">
              {participant.user.id === currentUserId ? "Vous" : participant.user.name}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void onGive(participant.peerId)}
              className="h-8 rounded-full px-2.5 text-xs text-voice hover:text-voice"
            >
              Donner la parole
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
