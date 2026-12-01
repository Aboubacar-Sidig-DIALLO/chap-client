"use client"

import { useEffect, useState } from "react"
import {
  CallEnd01Icon,
  LockIcon,
  Mic01Icon,
  MicOff01Icon,
  SmilePlusIcon,
  Video01Icon,
  VideoOffIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import { ReactionBar } from "@/features/chat/components/message-reactions"
import { lockedMicExplanation } from "../lib/participants"
import { useCall } from "./call-provider"

/** Le temps de lire pourquoi la caméra n'a pas pu s'ouvrir. */
const CAMERA_ERROR_MS = 4000

/** Bouton rond du direct, toujours accompagné de son libellé. */
const ROUND_KEY =
  "press grid size-14 place-items-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"

/**
 * Commandes du direct : micro, caméra, réactions, et sortie — des touches
 * rondes, chacune avec son icône d'usage courant et son libellé. Un micro coupé par le propriétaire ou un
 * administrateur reste bloqué : la touche le dit, et ne le rallume pas.
 */
export function CallControls() {
  const { call, session, isDirect } = useCall()
  const isJoined = call.status === "joined"
  const lockedBy = call.isMuted ? call.micLockedBy : null

  return (
    <div role="toolbar" aria-label={isDirect ? "Commandes de l'appel" : "Commandes du direct"} className="flex items-start justify-center gap-5 sm:gap-7">
      <ControlItem label={lockedBy ? "Micro bloqué" : call.isMuted ? "Micro coupé" : "Micro"}>
        <button
          type="button"
          role="switch"
          aria-checked={!call.isMuted}
          aria-label={lockedBy ? lockedMicExplanation(lockedBy) : "Micro"}
          title={lockedBy ? lockedMicExplanation(lockedBy) : undefined}
          disabled={!isJoined || lockedBy !== null}
          onClick={session.toggleMute}
          className={cn(
            ROUND_KEY,
            "relative",
            call.isMuted
              ? "bg-destructive/12 text-destructive"
              : "border bg-background text-foreground shadow-sm",
            // Bloqué, pas indisponible : la touche reste lisible.
            lockedBy && "disabled:opacity-100"
          )}
        >
          <HugeiconsIcon icon={call.isMuted ? MicOff01Icon : Mic01Icon} size={22} strokeWidth={1.8} />
          {lockedBy && (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full border bg-background text-destructive shadow-sm"
            >
              <HugeiconsIcon icon={LockIcon} size={11} strokeWidth={2.2} />
            </span>
          )}
        </button>
      </ControlItem>

      <CameraToggle
        isOn={call.cameraStream !== null}
        disabled={!isJoined}
        onToggle={session.setCamera}
      />

      <ControlItem label="Réagir">
        <Popover>
          <PopoverTrigger
            aria-label="Envoyer une réaction"
            disabled={!isJoined}
            className={cn(ROUND_KEY, "border bg-background shadow-sm data-popup-open:bg-muted")}
          >
            <HugeiconsIcon icon={SmilePlusIcon} size={22} strokeWidth={1.8} />
          </PopoverTrigger>
          {/* Reste ouverte : on enchaîne les réactions. */}
          <PopoverContent side="top" className="w-auto rounded-full p-1 shadow-lg">
            <ReactionBar onSelect={session.react} />
          </PopoverContent>
        </Popover>
      </ControlItem>

      <ControlItem label={isDirect ? "Raccrocher" : "Quitter"}>
        <button
          type="button"
          aria-label={isDirect ? "Raccrocher" : "Quitter le direct"}
          onClick={session.leave}
          className={cn(ROUND_KEY, "bg-destructive text-white shadow-md shadow-destructive/30")}
        >
          <HugeiconsIcon icon={CallEnd01Icon} size={22} strokeWidth={1.8} />
        </button>
      </ControlItem>
    </div>
  )
}

interface CameraToggleProps {
  isOn: boolean
  disabled: boolean
  /** Allume ou éteint la caméra ; rejette une `Error` lisible si elle est inaccessible. */
  onToggle: (on: boolean) => Promise<void>
}

/**
 * La caméra, comme partout ailleurs : une caméra vidéo, barrée quand elle
 * est éteinte. Allumée, la touche prend la couleur de la voix : on se sait
 * visible d'un coup d'œil. Pendant l'ouverture, elle patiente ; refusée, elle
 * dit pourquoi le temps de le lire.
 */
function CameraToggle({ isOn, disabled, onToggle }: CameraToggleProps) {
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => setError(null), CAMERA_ERROR_MS)
    return () => clearTimeout(timer)
  }, [error])

  async function toggle() {
    if (isStarting) return
    setError(null)
    setIsStarting(!isOn)
    try {
      await onToggle(!isOn)
    } catch (cameraError) {
      setError(cameraError instanceof Error ? cameraError.message : "Impossible d'accéder à la caméra")
    } finally {
      setIsStarting(false)
    }
  }

  const label = isStarting ? "Ouverture…" : error ? "Caméra bloquée" : "Caméra"

  return (
    <ControlItem label={label}>
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-label={error ? `Caméra : ${error}` : "Caméra"}
        aria-busy={isStarting}
        title={error ?? (isOn ? "Éteindre la caméra" : "Allumer la caméra")}
        disabled={disabled || isStarting}
        onClick={() => void toggle()}
        className={cn(
          ROUND_KEY,
          "transition-colors",
          isOn
            ? "bg-voice text-voice-foreground shadow-md shadow-voice/30"
            : error
              ? "bg-destructive/12 text-destructive"
              : "border bg-background text-foreground shadow-sm",
          // Pendant l'ouverture, la touche reste lisible : elle patiente.
          isStarting && "disabled:opacity-100"
        )}
      >
        {isStarting ? (
          <Spinner size={20} />
        ) : (
          <HugeiconsIcon icon={isOn ? Video01Icon : VideoOffIcon} size={22} strokeWidth={1.8} />
        )}
      </button>
      {/* Lu par les lecteurs d'écran au moment où la caméra est refusée. */}
      <span role="alert" className="sr-only">
        {error}
      </span>
    </ControlItem>
  )
}

function ControlItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2">
      {children}
      <span aria-hidden className="text-xs text-muted-foreground">
        {label}
      </span>
    </div>
  )
}
