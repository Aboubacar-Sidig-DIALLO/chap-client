"use client"

import { useEffect, useRef, useState } from "react"
import {
  ArrowDataTransferHorizontalIcon,
  FullScreenIcon,
  MicOff01Icon,
  Minimize01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { motion } from "motion/react"
import { ReducedMotionConfig, spring, useTempoTransition } from "@animate-ui/react/utils/motion"
import { cn } from "@/lib/utils"
import { VoiceHalo } from "@/features/chat/components/voice-halo"
import { getInitials } from "@/features/chat/lib/format"
import type { CallSnapshot, FloatingReaction } from "../lib/call-session"
import { getParticipantStream } from "../lib/participants"
import type { CallParticipant } from "../types"
import { useCall } from "./call-provider"
import { ParticipantOrb, RisingReactions, StreamVideo, WeakNetworkBadge } from "./participant-orb"

/** L'orbe de l'autre, seul sur la scène : plus grand qu'en groupe. */
const SOLO_ORB_SIZE = 168

/**
 * Appel entre deux personnes : on ne voit que l'autre.
 * - En audio, son orbe, seul au centre (le vôtre n'apprend rien : votre micro
 *   se lit sur sa touche).
 * - Dès qu'une caméra s'allume, l'autre occupe la scène et vous êtes en
 *   vignette ; toucher la vignette intervertit les deux, et la vue
 *   principale passe en plein écran, puis en revient.
 */
export function DirectCallView() {
  const { call, session, title } = useCall()
  const self = call.participants.find((participant) => participant.peerId === call.selfId)
  const other = call.participants.find((participant) => participant.peerId !== call.selfId)

  // Ça sonne : l'autre n'est pas encore là, son orbe l'attend.
  if (!other) return <RingingOrb name={title} />

  const hasVideo = other.video || (self?.video ?? false)
  if (!hasVideo || !self) {
    return (
      <ParticipantOrb
        participant={other}
        isSelf={false}
        stream={getParticipantStream(call, other.peerId)}
        getLevel={session.levelReader(other.peerId)}
        reactions={reactionsOf(call, other.peerId)}
        size={SOLO_ORB_SIZE}
        isNetworkWeak={call.weakPeerIds.has(other.peerId)}
      />
    )
  }

  return <VideoDuo self={self} other={other} />
}

function reactionsOf(call: CallSnapshot, peerId: string) {
  return call.reactions.filter((reaction) => reaction.peerId === peerId)
}

/** Avant la réponse : l'orbe de la personne appelée respire, en attendant. */
function RingingOrb({ name }: { name: string }) {
  return (
    <figure aria-label={`${name}, ça sonne`} className="flex flex-col items-center gap-3">
      <VoiceHalo size={SOLO_ORB_SIZE} tone="voice" isBreathing>
        <span aria-hidden className="font-semibold tracking-wide" style={{ fontSize: SOLO_ORB_SIZE * 0.3 }}>
          {getInitials(name)}
        </span>
      </VoiceHalo>
      <figcaption className="text-sm font-medium">{name}</figcaption>
    </figure>
  )
}

/** Où se trouve chacun dans la vue vidéo. */
type TilePlace = "main" | "corner" | "hidden"

/**
 * La vue vidéo à deux : l'autre en grand, vous en vignette (ou l'inverse).
 * Chaque tuile garde son élément vidéo d'une place à l'autre : l'échange
 * glisse sans coupure d'image.
 */
function VideoDuo({ self, other }: { self: CallParticipant; other: CallParticipant }) {
  const { call, session } = useCall()
  const containerRef = useRef<HTMLDivElement>(null)
  const layout = useTempoTransition(spring.reflow)
  const [isSelfMain, setIsSelfMain] = useState(false)
  const fullscreen = useFullscreen(containerRef)

  const mainName = isSelfMain ? "vous" : other.user.name
  const placeOf = (participant: CallParticipant): TilePlace => {
    const isMain = (participant === self) === isSelfMain
    if (isMain) return "main"
    return fullscreen.active ? "hidden" : "corner"
  }

  return (
    <ReducedMotionConfig>
      <div
        ref={containerRef}
        className={cn("relative size-full", fullscreen.active && "fixed inset-0 z-[60] bg-black")}
      >
        {[other, self].map((participant) => {
          const place = placeOf(participant)
          const isSelf = participant === self
          return (
            <motion.div
              key={participant.peerId}
              layout
              transition={layout}
              // Rayon tenu par Motion : il reste juste pendant l'agrandissement.
              style={{ borderRadius: place === "main" ? (fullscreen.active ? 0 : 24) : 16 }}
              className={cn(
                "overflow-hidden bg-neutral-900",
                place === "main" && "absolute inset-0",
                place === "corner" &&
                  "absolute right-3 bottom-3 z-10 aspect-[3/4] w-28 shadow-xl ring-2 ring-background sm:w-36",
                place === "hidden" && "hidden"
              )}
            >
              <VideoTile
                participant={participant}
                isSelf={isSelf}
                isMain={place === "main"}
                stream={getParticipantStream(call, participant.peerId)}
                getLevel={session.levelReader(participant.peerId)}
                reactions={reactionsOf(call, participant.peerId)}
                isNetworkWeak={isSelf ? call.isOwnNetworkWeak : call.weakPeerIds.has(participant.peerId)}
              />
              {/* La vignette entière intervertit les deux vues. */}
              {place === "corner" && (
                <button
                  type="button"
                  onClick={() => setIsSelfMain((current) => !current)}
                  aria-label={isSelf ? "Vous voir en grand" : `Voir ${participant.user.name} en grand`}
                  title="Intervertir"
                  className="absolute inset-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-inset"
                />
              )}
            </motion.div>
          )
        })}

        {/* Sur la vue principale : l'échange, et le plein écran. */}
        <div className="absolute top-3 right-3 z-20 flex gap-2">
          <TileAction
            icon={ArrowDataTransferHorizontalIcon}
            label="Intervertir les vues"
            onClick={() => setIsSelfMain((current) => !current)}
          />
          <TileAction
            icon={fullscreen.active ? Minimize01Icon : FullScreenIcon}
            label={fullscreen.active ? "Quitter le plein écran" : `Afficher ${mainName} en plein écran`}
            onClick={fullscreen.active ? fullscreen.exit : fullscreen.enter}
          />
        </div>
      </div>
    </ReducedMotionConfig>
  )
}

interface VideoTileProps {
  participant: CallParticipant
  isSelf: boolean
  isMain: boolean
  stream: MediaStream | null
  getLevel: () => number
  reactions: FloatingReaction[]
  isNetworkWeak: boolean
}

/** Une personne dans la vue vidéo : son image, ou son orbe si sa caméra est éteinte. */
function VideoTile({ participant, isSelf, isMain, stream, getLevel, reactions, isNetworkWeak }: VideoTileProps) {
  const { user, audio, video } = participant
  const name = isSelf ? "Vous" : user.name
  const orbSize = isMain ? 120 : 52

  return (
    <figure
      aria-label={`${name}${audio ? "" : ", micro coupé"}${video ? "" : ", caméra éteinte"}`}
      className="absolute inset-0"
    >
      {video && stream ? (
        <StreamVideo stream={stream} mirrored={isSelf} />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-muted">
          <VoiceHalo size={orbSize} tone={audio ? "voice" : "muted"} getLevel={audio ? getLevel : undefined}>
            <span aria-hidden className="font-semibold tracking-wide" style={{ fontSize: orbSize * 0.3 }}>
              {getInitials(user.name)}
            </span>
          </VoiceHalo>
        </div>
      )}

      {/* En bas : qui c'est, et si son micro est coupé. La vignette, petite, n'en garde que le micro. */}
      <figcaption
        className={cn(
          "absolute flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-full bg-black/45 text-white backdrop-blur",
          isMain ? "bottom-3 left-3 px-3 py-1.5 text-sm font-medium" : "bottom-1.5 left-1.5 px-1.5 py-1"
        )}
      >
        {!audio && <HugeiconsIcon icon={MicOff01Icon} size={isMain ? 14 : 12} strokeWidth={2} aria-hidden />}
        {isMain && <span className="truncate">{name}</span>}
        {!isMain && audio && <span className="px-0.5 text-[10px] font-medium">{name}</span>}
      </figcaption>

      {isMain && (
        <div className="absolute top-3 left-3">
          <WeakNetworkBadge isShown={isNetworkWeak} name={isSelf ? null : user.name} />
        </div>
      )}
      <div className="absolute inset-x-0 bottom-1/3">
        <RisingReactions reactions={reactions} />
      </div>
    </figure>
  )
}

interface TileActionProps {
  icon: typeof FullScreenIcon
  label: string
  onClick: () => void
}

/** Bouton rond posé sur la vidéo : lisible sur n'importe quelle image. */
function TileAction({ icon, label, onClick }: TileActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="press grid size-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur outline-none transition-colors hover:bg-black/60 focus-visible:ring-[3px] focus-visible:ring-white/60"
    >
      <HugeiconsIcon icon={icon} size={18} strokeWidth={2} />
    </button>
  )
}

/**
 * Plein écran de la vue vidéo : celui du navigateur quand il le permet,
 * sinon la vue couvre la fenêtre (iPhone). Échap, ou le bouton, en sort.
 */
function useFullscreen(ref: React.RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(false)

  useEffect(() => {
    if (!active) return
    // Sorti par le navigateur (Échap, geste) : la vue suit.
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setActive(false)
    }
    // Sans plein écran du navigateur, Échap ramène quand même.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.fullscreenElement) setActive(false)
    }
    document.addEventListener("fullscreenchange", onFullscreenChange)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [active])

  // Quitter l'appel (ou la vue) sort aussi du plein écran.
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen()
    },
    []
  )

  return {
    active,
    enter: () => {
      setActive(true)
      ref.current?.requestFullscreen?.().catch(() => {
        // Refusé ou indisponible : la vue couvre la fenêtre, c'est déjà bien.
      })
    },
    exit: () => {
      setActive(false)
      if (document.fullscreenElement) void document.exitFullscreen()
    },
  }
}
