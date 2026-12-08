"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { CallEnd01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Float } from "@/components/float"
import { useActiveCall } from "../hooks/use-active-call"
import { useCallAudioFocus } from "../hooks/use-call-audio-focus"
import { activeCall, isCallPageOpen, type ActiveCall, type EndedCall } from "../lib/active-call"
import { applySink, fadeVolume, resolveCallOutput, type CallOutput } from "../lib/audio-output"
import { callAudioFocus } from "../lib/call-audio-focus"
import { CallMiniCard } from "./call-mini"
import { LiveDot } from "./live-dot"

/**
 * L'appel en cours continue pendant qu'on navigue : son son, toujours ; et,
 * hors de sa conversation, un mini-appel flottant pour y revenir, couper son
 * micro ou raccrocher. À monter une fois, à la racine de l'application.
 */
export function ActiveCallLayer() {
  const state = useActiveCall()
  const { call, ended } = state
  const fade = useTempoTransition(transition.fade)
  const isAway = call !== null && !isCallPageOpen(state)

  return (
    <>
      {call && <CallAudio call={call} />}
      <AnimatePresence>
        {isAway && call && (
          <motion.div
            key="call-away"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: fade }}
            exit={{ opacity: 0, transition: fade }}
          >
            <AwayCall call={call} />
          </motion.div>
        )}
        {ended && !call && (
          <motion.div
            key="call-ended"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: fade }}
            exit={{ opacity: 0, y: 8, transition: fade }}
            className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex justify-center px-4"
          >
            <EndedNotice ended={ended} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

/**
 * Le son des autres participants, joué que la scène soit ouverte, réduite, ou
 * sa conversation quittée ; et un garde-fou si l'on ferme l'onglet en plein appel.
 */
function CallAudio({ call }: { call: ActiveCall }) {
  const { session } = call
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getServerSnapshot)
  const isJoined = snapshot.status === "joined"

  // Fermer ou recharger l'onglet couperait l'appel : le navigateur demande confirmation.
  useEffect(() => {
    if (!isJoined) return
    function confirmLeave(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    window.addEventListener("beforeunload", confirmLeave)
    return () => window.removeEventListener("beforeunload", confirmLeave)
  }, [isJoined])

  const output = useCallOutput(snapshot.isSpeakerOn)
  const { isDucked } = useCallAudioFocus()
  if (!output) return null

  return [...snapshot.remoteStreams].map(([peerId, stream]) => (
    <RemoteAudio key={peerId} stream={stream} output={output} isDucked={isDucked} />
  ))
}

/**
 * La sortie de l'appel (haut-parleur ou écouteur), recalculée quand on bascule
 * ou qu'un casque se branche ; partagée avec les lecteurs de vocaux, qui
 * sortent au même endroit. `null` le temps de la trouver.
 */
function useCallOutput(isSpeakerOn: boolean) {
  const [output, setOutput] = useState<CallOutput | null>(null)

  useEffect(() => {
    // Un choix plus récent (bascule rapide) annule celui-ci.
    const controller = new AbortController()
    async function resolve() {
      const next = await resolveCallOutput(isSpeakerOn)
      if (controller.signal.aborted) return
      setOutput(next)
      callAudioFocus.setOutput(next)
    }
    void resolve()
    navigator.mediaDevices?.addEventListener("devicechange", resolve)
    return () => {
      controller.abort()
      navigator.mediaDevices?.removeEventListener("devicechange", resolve)
    }
  }, [isSpeakerOn])

  // L'appel terminé : les vocaux retrouvent la sortie par défaut.
  useEffect(() => () => callAudioFocus.setOutput(null), [])

  return output
}

/** Le son de l'appel pendant qu'un vocal joue : assez bas pour suivre le vocal, assez haut pour ne rien manquer. */
const DUCKED_LEVEL = 0.25
/** Baisser vite, pour que le vocal démarre net ; remonter en douceur. */
const DUCK_FADE_MS = 250
const RESTORE_FADE_MS = 600

/**
 * La voix d'un participant, sur la sortie de l'appel. Pendant qu'un vocal
 * joue, elle baisse en fondu (rien n'est coupé), puis remonte à la fin.
 */
function RemoteAudio({ stream, output, isDucked }: { stream: MediaStream; output: CallOutput; isDucked: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  /** Le premier volume se pose d'emblée : pas de fondu depuis le plein volume. */
  const isVolumeSetRef = useRef(false)

  useEffect(() => {
    const element = audioRef.current
    if (element && element.srcObject !== stream) element.srcObject = stream
  }, [stream])

  useEffect(() => {
    if (audioRef.current) void applySink(audioRef.current, output.sinkId)
  }, [output.sinkId])

  useEffect(() => {
    const element = audioRef.current
    if (!element) return
    const target = output.volume * (isDucked ? DUCKED_LEVEL : 1)
    if (!isVolumeSetRef.current) {
      isVolumeSetRef.current = true
      element.volume = target
      return
    }
    return fadeVolume(element, target, target < element.volume ? DUCK_FADE_MS : RESTORE_FADE_MS)
  }, [output.volume, isDucked])

  return <audio ref={audioRef} autoPlay />
}

/** Hors de sa conversation : le mini-appel flotte sur toute l'application, et y ramène d'un geste. */
function AwayCall({ call }: { call: ActiveCall }) {
  const router = useRouter()
  const { session } = call
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getServerSnapshot)

  function returnToCall() {
    activeCall.setExpanded(true)
    router.push(call.href)
  }

  return (
    <Float
      scope="viewport"
      defaultCorner="bottom-right"
      storageKey="chat:call-away"
      label={call.isDirect ? `Appel en cours avec ${call.title}` : `Direct en cours : ${call.title}`}
      live={snapshot.status === "joined"}
      edgePeek={<LiveDot className="size-2.5" />}
    >
      <CallMiniCard
        call={snapshot}
        session={session}
        title={call.title}
        isDirect={call.isDirect}
        currentUserId={call.currentUserId}
        onOpen={returnToCall}
        showGroupName
      />
    </Float>
  )
}

/** L'appel s'est terminé pendant qu'on était ailleurs : on le dit, puis l'annonce s'efface. */
function EndedNotice({ ended }: { ended: EndedCall }) {
  const label = ended.isDirect ? `Appel avec ${ended.title} terminé` : `Direct « ${ended.title} » terminé`

  return (
    <div
      role="status"
      className="flex max-w-sm items-center gap-2.5 rounded-full border bg-card/95 py-2 pr-4 pl-2.5 text-sm shadow-xl backdrop-blur-lg"
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
        <HugeiconsIcon icon={CallEnd01Icon} size={16} strokeWidth={1.8} />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-medium">{label}</span>
        {ended.error && <span className="block truncate text-xs text-muted-foreground">{ended.error}</span>}
      </span>
    </div>
  )
}
