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
  VolumeHighIcon,
  VolumeLowIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import { ReactionBar } from "@/features/chat/components/message-reactions"
import { micRestriction } from "../lib/participants"
import { useCall } from "./call-provider"

/** Le temps de lire pourquoi la caméra n'a pas pu s'ouvrir. */
const CAMERA_ERROR_MS = 4000

/** Touche ronde du direct : compacte dans la barre mobile, plus large sur grand écran. */
const ROUND_KEY =
  "press grid size-12 shrink-0 place-items-center rounded-full outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 sm:size-14"

/** Les trois états d'une touche : au repos, allumée (couleur de la voix), coupée. */
const KEY_TONE = {
  idle: "bg-foreground/[0.06] text-foreground hover:bg-foreground/10",
  on: "bg-voice text-voice-foreground shadow-md shadow-voice/30",
  off: "bg-destructive/12 text-destructive",
} as const

/**
 * Commandes du direct : micro, haut-parleur, caméra, réactions, et sortie.
 *
 * Sur mobile, une barre flottante d'une seule rangée, comme les applications
 * d'appel d'aujourd'hui : des icônes d'usage courant, dont la couleur dit
 * l'état, puis le raccrochage, une pilule rouge à part. Sur grand écran, les
 * touches s'espacent et chacune affiche son libellé. Le nom accessible reste
 * toujours sur la touche.
 *
 * Un micro coupé par le propriétaire ou un administrateur reste bloqué : la
 * touche le dit (cadenas), et ne le rallume pas.
 */
export function CallControls() {
  const { call, session, isDirect, currentUserId } = useCall()
  const isJoined = call.status === "joined"
  const restriction = micRestriction(call, currentUserId)

  return (
    <div
      role="toolbar"
      aria-label={isDirect ? "Commandes de l'appel" : "Commandes du direct"}
      className={cn(
        // Mobile : une pilule givrée qui flotte au-dessus du bas de l'écran.
        "mx-auto flex w-fit items-center gap-2 rounded-full border border-border/60 bg-card/80 p-2 shadow-xl shadow-black/10 backdrop-blur-xl",
        // Grand écran : une rangée aérée, sans cadre.
        "sm:items-start sm:gap-7 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none"
      )}
    >
      <ControlItem label={restriction?.label ?? (call.isMuted ? "Micro coupé" : "Micro")}>
        <button
          type="button"
          role="switch"
          aria-checked={!call.isMuted}
          aria-label={restriction ? restriction.explanation : "Micro"}
          title={restriction?.explanation}
          disabled={!isJoined || restriction !== null}
          onClick={session.toggleMute}
          className={cn(
            ROUND_KEY,
            "relative",
            call.isMuted ? KEY_TONE.off : KEY_TONE.idle,
            // Bloqué, pas indisponible : la touche reste lisible.
            restriction && "disabled:opacity-100"
          )}
        >
          <HugeiconsIcon icon={call.isMuted ? MicOff01Icon : Mic01Icon} size={22} strokeWidth={1.8} />
          {restriction && (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full border bg-background text-destructive shadow-sm"
            >
              <HugeiconsIcon icon={LockIcon} size={11} strokeWidth={2.2} />
            </span>
          )}
        </button>
      </ControlItem>

      {/* Libellé fixe, comme sur un téléphone : la couleur dit s'il est allumé. */}
      <ControlItem label="Haut-parleur">
        <button
          type="button"
          role="switch"
          aria-checked={call.isSpeakerOn}
          aria-label="Haut-parleur"
          title={call.isSpeakerOn ? "Passer à l'écouteur" : "Activer le haut-parleur"}
          disabled={!isJoined}
          onClick={session.toggleSpeaker}
          className={cn(ROUND_KEY, call.isSpeakerOn ? KEY_TONE.on : KEY_TONE.idle)}
        >
          <HugeiconsIcon icon={call.isSpeakerOn ? VolumeHighIcon : VolumeLowIcon} size={22} strokeWidth={1.8} />
        </button>
      </ControlItem>

      <CameraToggle isOn={call.cameraStream !== null} disabled={!isJoined} onToggle={session.setCamera} />

      <ControlItem label="Réagir">
        <Popover>
          <PopoverTrigger
            aria-label="Envoyer une réaction"
            disabled={!isJoined}
            className={cn(ROUND_KEY, KEY_TONE.idle, "data-popup-open:bg-foreground/12")}
          >
            <HugeiconsIcon icon={SmilePlusIcon} size={22} strokeWidth={1.8} />
          </PopoverTrigger>
          {/* Reste ouverte : on enchaîne les réactions. */}
          <PopoverContent side="top" sideOffset={12} className="w-auto rounded-full p-1 shadow-lg">
            <ReactionBar onSelect={session.react} />
          </PopoverContent>
        </Popover>
      </ControlItem>

      {/* Mobile : le raccrochage se détache des réglages. */}
      <span aria-hidden className="mx-0.5 h-7 w-px bg-border sm:hidden" />

      <ControlItem label={isDirect ? "Raccrocher" : "Quitter"}>
        <button
          type="button"
          aria-label={isDirect ? "Raccrocher" : "Quitter le direct"}
          onClick={session.leave}
          className={cn(
            ROUND_KEY,
            // Mobile : une pilule, plus facile à viser ; grand écran : ronde comme les autres.
            "w-16 bg-destructive text-white shadow-md shadow-destructive/30 hover:bg-destructive/90 sm:w-14"
          )}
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
    <ControlItem label={label} hint={error}>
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
          isOn ? KEY_TONE.on : error ? KEY_TONE.off : KEY_TONE.idle,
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

interface ControlItemProps {
  /** Libellé visible sur grand écran (sur mobile, la barre s'en passe). */
  label: string
  /**
   * Message bref à montrer au-dessus de la touche sur mobile, où le libellé
   * est masqué (caméra refusée…). `null` : rien à dire.
   */
  hint?: string | null
  children: React.ReactNode
}

/** Une touche et son libellé, centrés ; le libellé tient sur une ligne, même long. */
function ControlItem({ label, hint, children }: ControlItemProps) {
  return (
    <div className="relative flex min-w-0 flex-col items-center gap-2">
      {children}
      <span aria-hidden className="hidden max-w-full truncate text-xs text-muted-foreground sm:block">
        {label}
      </span>
      {hint && (
        <span
          aria-hidden
          className="absolute bottom-full left-1/2 mb-4 -translate-x-1/2 rounded-full bg-foreground px-3 py-1.5 text-xs font-medium whitespace-nowrap text-background shadow-lg animate-in fade-in slide-in-from-bottom-1 sm:hidden"
        >
          {hint}
        </span>
      )}
    </div>
  )
}
