"use client"

import { useState } from "react"
import {
  LockIcon,
  Crown02Icon,
  HandIcon,
  Mic01Icon,
  MicOff01Icon,
  MoreHorizontalIcon,
  SignalLow01Icon,
  UserIcon,
  UserRemove01Icon,
  UserStar01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import {
  blur,
  ReducedMotionConfig,
  transition,
  useShouldReduceMotion,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu"
import { cn } from "@/lib/utils"
import { Emoji } from "@/features/chat/components/emoji"
import { VoiceHalo } from "@/features/chat/components/voice-halo"
import { getInitials } from "@/features/chat/lib/format"
import { RoleBadge } from "@/features/social/components/group-info/shared"
import { REACTION_LIFETIME_MS } from "../lib/config"
import type { FloatingReaction } from "../lib/call-session"
import type { FloorStatus } from "../lib/participants"
import type { CallParticipant } from "../types"

interface ParticipantOrbProps {
  participant: CallParticipant
  isSelf: boolean
  /** Son et image du participant (votre caméra, pour vous). */
  stream: MediaStream | null
  /** Volume lu à chaque image : les ondes s'ouvrent quand il parle. */
  getLevel: () => number
  reactions: FloatingReaction[]
  size: number
  /**
   * Sa connexion faiblit (« Réseau faible ») : sa voix peut hacher. Pour vous,
   * c'est votre propre réseau.
   */
  isNetworkWeak?: boolean
  /**
   * Vu par un propriétaire ou administrateur qui a la main sur lui : couper
   * son micro, le retirer du direct.
   */
  moderation?: ParticipantModeration
  /** Tour de parole : il parle, ou il attend son tour (avec son rang). */
  floorStatus?: FloorStatus
  /** L'hôte gère le direct (ni propriétaire ni administrateur présents). */
  isManagingHost?: boolean
}

/** Ce qu'un propriétaire ou administrateur peut faire d'un participant ; chaque action renvoie l'erreur à afficher, ou `null`. */
export interface ParticipantModeration {
  /** Coupe et bloque son micro : lui ne pourra pas le rallumer. */
  onMute: () => Promise<string | null>
  /** Réactive son micro bloqué ; absent s'il a été coupé de plus haut que soi. */
  onUnmute?: () => Promise<string | null>
  onRemove: () => Promise<string | null>
  /** Il a la parole (tour de parole) : la lui retirer, elle passe au suivant. */
  onRevokeFloor?: () => void
}

/**
 * Un participant du direct : un orbe vocal dont les ondes suivent sa voix.
 * Caméra allumée, l'orbe devient une bulle vidéo ronde, toujours entourée de
 * ses ondes. Ses réactions s'envolent au-dessus de lui.
 */
export function ParticipantOrb({
  participant,
  isSelf,
  stream,
  getLevel,
  reactions,
  size,
  isNetworkWeak = false,
  moderation,
  floorStatus = null,
  isManagingHost = false,
}: ParticipantOrbProps) {
  const { user, audio, video, role } = participant
  const isMuted = !audio
  // Coupé par le propriétaire ou un administrateur : seuls eux le réactivent.
  const lockedBy = participant.micLockedBy
  const name = isSelf ? "Vous" : user.name
  const [error, setError] = useState<string | null>(null)

  /** Lance l'action ; son refus (droits changés, déjà parti…) s'affiche sous le nom. */
  function perform(action: () => Promise<string | null>) {
    setError(null)
    void action().then(setError)
  }

  return (
    <figure
      aria-label={`${name}${floorStatus?.kind === "speaking" ? ", a la parole" : floorStatus?.kind === "waiting" ? `, ${floorStatus.position}${floorStatus.position === 1 ? "er" : "e"} à demander la parole` : ""}${role === "owner" ? ", propriétaire du groupe" : role === "host" ? ", hôte du direct" : ""}${user.isGuest ? ", invité" : ""}${lockedBy ? `, micro coupé par ${lockedBy.name}` : isMuted ? ", micro coupé" : ""}${video ? ", caméra allumée" : ""}${isNetworkWeak ? ", réseau faible" : ""}`}
      className="relative flex flex-col items-center gap-3"
    >
      <div className="relative">
        <VoiceHalo
          size={size}
          tone={isMuted ? "muted" : "voice"}
          getLevel={isMuted ? undefined : getLevel}
        >
          {video && stream ? (
            <StreamVideo stream={stream} mirrored={isSelf} className="rounded-full" />
          ) : (
            <span aria-hidden className="font-semibold tracking-wide" style={{ fontSize: size * 0.3 }}>
              {getInitials(user.name)}
            </span>
          )}
        </VoiceHalo>

        {/* Propriétaire ou administrateur : la main sur ce participant, en haut de l'orbe. */}
        {/* Tour de parole, en haut à gauche : il parle, ou sa main est levée (avec son rang). */}
        {floorStatus && <FloorBadge status={floorStatus} />}

        {/* Le propriétaire : une couronne en haut de l'orbe (nul ne le gère : pas de menu à cette place). */}
        {role === "owner" && <OwnerCrown />}
        {/* L'hôte : son étoile à la même place ; son menu, s'il en a un, passe en bas à gauche. */}
        {role === "host" && <HostStar isManaging={isManagingHost} />}

        {moderation && (
          <ModerationMenu
            placement={role === "host" ? "bottom" : "top"}
            name={user.name}
            isMuted={isMuted}
            lockedBy={lockedBy?.name ?? null}
            onMute={() => perform(moderation.onMute)}
            onUnmute={moderation.onUnmute && (() => perform(moderation.onUnmute!))}
            onRemove={() => perform(moderation.onRemove)}
            onRevokeFloor={floorStatus?.kind === "speaking" ? moderation.onRevokeFloor : undefined}
          />
        )}

        {/* Micro coupé : une pastille sur le bord de l'orbe. */}
        {isMuted && <MutedPill lockedBy={lockedBy?.name ?? null} />}
      </div>

      <figcaption className="flex max-w-full flex-col items-center gap-1">
        <span className="max-w-full truncate text-sm font-medium">{name}</span>
        {role === "guest" && <GuestBadge />}
        {role === "admin" && <RoleBadge role={role} className="px-1.5 text-[11px]" />}
        <WeakNetworkBadge isShown={isNetworkWeak} name={isSelf ? null : user.name} />
        {error && (
          <span role="alert" className="max-w-40 text-center text-[11px] text-destructive">
            {error}
          </span>
        )}
      </figcaption>

      <RisingReactions reactions={reactions} />
    </figure>
  )
}

/**
 * « Réseau faible », sous l'orbe : on comprend pourquoi sa voix hache, au
 * lieu de demander « tu m'entends ? ». Il apparaît et s'efface en douceur.
 * `name` : `null` pour vous (c'est alors votre propre réseau).
 */
export function WeakNetworkBadge({ isShown, name }: { isShown: boolean; name: string | null }) {
  const swap = useTempoTransition(transition.swap)
  const explanation = name
    ? `La connexion de ${name} faiblit : sa voix peut hacher ou arriver en retard.`
    : "Votre connexion faiblit : les autres peuvent vous entendre hacher."

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {isShown && (
          <motion.span
            key="weak-network"
            title={explanation}
            initial={{ opacity: 0, y: -4, filter: blur.icon }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: swap }}
            exit={{ opacity: 0, y: -4, filter: blur.icon, transition: swap }}
            className="flex items-center gap-1 rounded-full bg-orange-500/14 px-2 py-0.5 text-[11px] font-medium text-orange-700 dark:text-orange-300"
          >
            <HugeiconsIcon icon={SignalLow01Icon} size={12} strokeWidth={2.2} aria-hidden />
            {name ? "Réseau faible" : "Votre réseau est faible"}
          </motion.span>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}

const GUEST_BADGE_CLASS =
  "flex items-center gap-1 rounded-full bg-amber-500/14 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"

/** Personne extérieure au groupe, présente le temps de l'appel. */
function GuestBadge() {
  return (
    <span className={GUEST_BADGE_CLASS}>
      <HugeiconsIcon icon={UserIcon} size={11} strokeWidth={2.2} aria-hidden />
      Invité
    </span>
  )
}

/** Au tour de parole : le micro de l'orateur, ou la main levée de qui attend, avec son rang. */
function FloorBadge({ status }: { status: NonNullable<FloorStatus> }) {
  const isSpeaking = status.kind === "speaking"
  return (
    <span
      aria-hidden
      className={cn(
        "absolute top-[4%] left-[4%] flex h-8 min-w-8 items-center justify-center gap-0.5 rounded-full px-1.5 shadow-md",
        isSpeaking ? "bg-voice text-voice-foreground" : "bg-background text-amber-700 dark:text-amber-300"
      )}
    >
      <HugeiconsIcon icon={isSpeaking ? Mic01Icon : HandIcon} size={15} strokeWidth={2} />
      {!isSpeaking && <span className="text-xs font-semibold tabular-nums">{status.position}</span>}
    </span>
  )
}

/** Couronne du propriétaire du groupe, posée en haut à droite de son orbe. */
function OwnerCrown() {
  return (
    <span
      title="Propriétaire du groupe"
      className="absolute top-[4%] right-[4%] grid size-8 place-items-center rounded-full bg-background text-amber-600 shadow-md dark:text-amber-300"
    >
      <HugeiconsIcon icon={Crown02Icon} size={16} strokeWidth={2} aria-hidden />
    </span>
  )
}

/**
 * L'hôte (qui a lancé l'appel), en haut à droite de son orbe comme la
 * couronne. Il gère le direct en l'absence du propriétaire et des
 * administrateurs ; sinon, l'icône s'estompe : la main est à eux.
 */
function HostStar({ isManaging }: { isManaging: boolean }) {
  return (
    <span
      title={
        isManaging
          ? "Hôte : a lancé l’appel et gère le direct en l’absence du propriétaire et des administrateurs"
          : "Hôte : a lancé l’appel ; le propriétaire ou un administrateur gère le direct"
      }
      className={cn(
        "absolute top-[4%] right-[4%] grid size-8 place-items-center rounded-full bg-background shadow-md transition-colors",
        isManaging ? "text-voice" : "text-muted-foreground"
      )}
    >
      <HugeiconsIcon icon={UserStar01Icon} size={16} strokeWidth={2} aria-hidden />
    </span>
  )
}

/**
 * Micro coupé, sur le bord de l'orbe. Coupé par le propriétaire ou un
 * administrateur : un cadenas le dit, et qui l'a fait.
 */
function MutedPill({ lockedBy }: { lockedBy: string | null }) {
  return (
    <span
      title={lockedBy ? `Micro coupé par ${lockedBy}` : undefined}
      className={cn(
        "absolute right-[4%] bottom-[4%] grid size-7 place-items-center rounded-full bg-background shadow-md",
        lockedBy ? "text-destructive" : "text-muted-foreground"
      )}
    >
      <HugeiconsIcon icon={lockedBy ? LockIcon : MicOff01Icon} size={14} strokeWidth={2} aria-hidden />
    </span>
  )
}

interface ModerationMenuProps {
  /** En haut à droite ; en bas à gauche quand cette place porte déjà l'étoile de l'hôte. */
  placement: "top" | "bottom"
  name: string
  isMuted: boolean
  /** Qui a bloqué son micro, s'il l'est. */
  lockedBy: string | null
  onMute: () => void
  /** Absent : coupé de plus haut que soi, on ne peut pas le réactiver. */
  onUnmute?: () => void
  onRemove: () => void
  /** Il a la parole : la lui retirer. */
  onRevokeFloor?: () => void
}

/**
 * La main du propriétaire ou d'un administrateur sur un participant : couper
 * son micro (bloqué : lui ne peut plus le rallumer), le réactiver, ou le
 * retirer du direct (confirmé, il n'y revient pas tant qu'il dure).
 */
function ModerationMenu({
  placement,
  name,
  isMuted,
  lockedBy,
  onMute,
  onUnmute,
  onRemove,
  onRevokeFloor,
}: ModerationMenuProps) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  return (
    <>
      <Menu>
        <MenuTrigger
          aria-label={`Gérer ${name} dans le direct`}
          className={cn(
            "absolute",
            placement === "top" ? "top-[4%] right-[4%]" : "bottom-[4%] left-[4%]",
            "press grid size-8 place-items-center rounded-full bg-background text-muted-foreground shadow-md outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-popup-open:text-foreground"
          )}
        >
          <HugeiconsIcon icon={MoreHorizontalIcon} size={16} strokeWidth={2.2} />
        </MenuTrigger>
        <MenuContent align="end">
          {/* Tour de parole : en premier, c'est le geste attendu sur qui monopolise la parole. */}
          {onRevokeFloor && (
            <MenuItem onClick={onRevokeFloor}>
              <HugeiconsIcon icon={HandIcon} strokeWidth={2} />
              Retirer la parole
            </MenuItem>
          )}
          {lockedBy !== null ? (
            <MenuItem onClick={onUnmute} disabled={!onUnmute}>
              <HugeiconsIcon icon={onUnmute ? Mic01Icon : LockIcon} strokeWidth={2} />
              {onUnmute ? "Réactiver son micro" : `Micro coupé par ${lockedBy}`}
            </MenuItem>
          ) : (
            // Déjà coupé par lui : le bloquer l'empêche de le rallumer.
            <MenuItem onClick={onMute}>
              <HugeiconsIcon icon={isMuted ? LockIcon : MicOff01Icon} strokeWidth={2} />
              {isMuted ? "Bloquer son micro" : "Couper son micro"}
            </MenuItem>
          )}
          <MenuItem tone="destructive" onClick={() => setIsConfirmOpen(true)}>
            <HugeiconsIcon icon={UserRemove01Icon} strokeWidth={2} />
            Retirer du direct
          </MenuItem>
        </MenuContent>
      </Menu>
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title={`Retirer ${name} du direct ?`}
        description="Il quittera le direct aussitôt et ne pourra pas y revenir tant qu'il dure."
        confirmLabel="Retirer"
        onConfirm={onRemove}
      />
    </>
  )
}

interface StreamVideoProps {
  stream: MediaStream
  /** Votre propre image, en miroir : on s'y attend. */
  mirrored: boolean
  className?: string
}

/** La vidéo d'un participant, qui remplit son cadre (disque de l'orbe, ou tuile). */
export function StreamVideo({ stream, mirrored, className }: StreamVideoProps) {
  return (
    <video
      autoPlay
      playsInline
      // Le son passe par `RemoteAudio` (et le sien ne doit pas revenir en écho).
      muted
      ref={(element) => {
        if (element && element.srcObject !== stream) element.srcObject = stream
      }}
      className={cn("absolute inset-0 size-full object-cover", mirrored && "-scale-x-100", className)}
    />
  )
}

/** Chaque réaction monte en ondulant puis s'efface ; sous « réduire les animations », elle apparaît sur place. */
export function RisingReactions({ reactions }: { reactions: FloatingReaction[] }) {
  const reduceMotion = useShouldReduceMotion()

  return (
    <ReducedMotionConfig>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex justify-center">
        <AnimatePresence>
          {reactions.map((reaction) => {
            // Une dérive propre à chaque réaction : elles ne se superposent pas.
            const drift = ((reaction.id * 37) % 60) - 30
            return (
              <motion.span
                key={reaction.id}
                className="absolute"
                initial={{ opacity: 0, y: 0, x: 0, scale: 0.6 }}
                animate={
                  reduceMotion
                    ? { opacity: [0, 1, 1, 0], scale: 1 }
                    : {
                        opacity: [0, 1, 1, 0],
                        y: -140,
                        x: [0, drift, drift * 0.4],
                        scale: [0.6, 1.15, 1],
                      }
                }
                transition={{ duration: REACTION_LIFETIME_MS / 1000, ease: "easeOut" }}
              >
                <Emoji emoji={reaction.emoji} size={40} animated />
              </motion.span>
            )
          })}
        </AnimatePresence>
      </div>
    </ReducedMotionConfig>
  )
}
