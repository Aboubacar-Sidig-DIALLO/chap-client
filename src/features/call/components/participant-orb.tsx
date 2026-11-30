"use client"

import { useState } from "react"
import { Cancel01Icon, MicOff01Icon, SignalLow01Icon, UserIcon } from "@hugeicons/core-free-icons"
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
import { cn } from "@/lib/utils"
import { Emoji } from "@/features/chat/components/emoji"
import { VoiceHalo } from "@/features/chat/components/voice-halo"
import { getInitials } from "@/features/chat/lib/format"
import { REACTION_LIFETIME_MS } from "../lib/config"
import type { FloatingReaction } from "../lib/call-session"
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
  /** Invité, vu par un propriétaire ou administrateur : le retirer de l'appel (erreur renvoyée, ou `null`). */
  onRemove?: () => Promise<string | null>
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
  onRemove,
}: ParticipantOrbProps) {
  const { user, audio, video } = participant
  const isMuted = !audio
  const name = isSelf ? "Vous" : user.name

  return (
    <figure
      aria-label={`${name}${user.isGuest ? ", invité" : ""}${isMuted ? ", micro coupé" : ""}${video ? ", caméra allumée" : ""}${isNetworkWeak ? ", réseau faible" : ""}`}
      className="relative flex flex-col items-center gap-3"
    >
      <div className="relative">
        <VoiceHalo
          size={size}
          tone={isMuted ? "muted" : "voice"}
          getLevel={isMuted ? undefined : getLevel}
        >
          {video && stream ? (
            <StreamVideo stream={stream} mirrored={isSelf} />
          ) : (
            <span aria-hidden className="font-semibold tracking-wide" style={{ fontSize: size * 0.3 }}>
              {getInitials(user.name)}
            </span>
          )}
        </VoiceHalo>

        {/* Micro coupé : une pastille sur le bord de l'orbe. */}
        {isMuted && (
          <span className="absolute right-[4%] bottom-[4%] grid size-7 place-items-center rounded-full bg-background text-muted-foreground shadow-md">
            <HugeiconsIcon icon={MicOff01Icon} size={14} strokeWidth={2} aria-hidden />
          </span>
        )}
      </div>

      <figcaption className="flex max-w-full flex-col items-center gap-1">
        <span className="max-w-full truncate text-sm font-medium">{name}</span>
        {user.isGuest && (onRemove ? <RemovableGuestBadge name={user.name} onRemove={onRemove} /> : <GuestBadge />)}
        <WeakNetworkBadge isShown={isNetworkWeak} name={isSelf ? null : user.name} />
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
function WeakNetworkBadge({ isShown, name }: { isShown: boolean; name: string | null }) {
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

/** Pour le propriétaire et les administrateurs : l'étiquette « Invité » permet de le retirer. */
function RemovableGuestBadge({ name, onRemove }: { name: string; onRemove: () => Promise<string | null> }) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <>
      <button
        type="button"
        onClick={() => setIsConfirmOpen(true)}
        aria-label={`${name} est invité : le retirer de l'appel`}
        className={cn(GUEST_BADGE_CLASS, "press outline-none hover:bg-amber-500/24 focus-visible:ring-2 focus-visible:ring-ring/50")}
      >
        <HugeiconsIcon icon={UserIcon} size={11} strokeWidth={2.2} aria-hidden />
        Invité
        <HugeiconsIcon icon={Cancel01Icon} size={10} strokeWidth={2.4} aria-hidden className="opacity-70" />
      </button>
      {error && (
        <span role="alert" className="max-w-40 text-center text-[11px] text-destructive">
          {error}
        </span>
      )}
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title={`Retirer ${name} de l'appel ?`}
        description="Il quittera l'appel aussitôt et ne pourra plus y revenir avec son lien."
        confirmLabel="Retirer"
        onConfirm={() => {
          setError(null)
          void onRemove().then(setError)
        }}
      />
    </>
  )
}

/** La vidéo remplit le disque de l'orbe. */
function StreamVideo({ stream, mirrored }: { stream: MediaStream; mirrored: boolean }) {
  return (
    <video
      autoPlay
      playsInline
      // Le son passe par `RemoteAudio` (et le sien ne doit pas revenir en écho).
      muted
      ref={(element) => {
        if (element && element.srcObject !== stream) element.srcObject = stream
      }}
      className={cn("absolute inset-0 size-full rounded-full object-cover", mirrored && "-scale-x-100")}
    />
  )
}

/** Chaque réaction monte en ondulant puis s'efface ; sous « réduire les animations », elle apparaît sur place. */
function RisingReactions({ reactions }: { reactions: FloatingReaction[] }) {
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
