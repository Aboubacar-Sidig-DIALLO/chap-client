"use client"

import { useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowUp01Icon, CallRinging02Icon, HeadsetIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ReducedMotionConfig, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { VoiceNotePlayer } from "@/features/chat/components/voice-note-player"
import { getErrorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useCallCountdown } from "../hooks/use-call-countdown"
import type { CountdownPart } from "../lib/countdown"
import type { CallPhase } from "../lib/scheduled-call"
import type { GroupVoiceDescription, PublicUser } from "../types"

/** Le nom de chaque case, en toutes lettres sous le chiffre. */
const UNIT_LABELS: Record<CountdownPart["unit"], string> = { j: "jours", h: "heures", min: "minutes", s: "secondes" }

interface ScheduledCallTicketProps {
  /** Heure de l'appel (ISO 8601). */
  at: string
  /** Qui l'a prévu ; `null` s'il a supprimé son compte. */
  by?: Pick<PublicUser, "name"> | null
  /** Son sujet (« Point de la semaine ») : le titre du billet. */
  title?: string | null
  /** Ses détails, en quelques lignes. */
  description?: string | null
  /** Ses détails de vive voix, à la place de l'écrit. */
  voice?: GroupVoiceDescription | null
  /** Annule l'appel (après confirmation) ; absent si l'on n'en a pas le droit. */
  onCancel?: () => Promise<unknown>
  /** Le modifie (sujet, détails, heure) ; absent si l'on ne peut pas lancer d'appel. */
  onEdit?: () => void
  /** C'est l'heure : rejoindre l'appel (le lancer, si personne ne l'a fait). */
  onJoin?: () => void
  /** Le replier en bandeau (dans la conversation) ; absent : il reste ouvert. */
  onCollapse?: () => void
}

/**
 * Le billet d'un appel de groupe prévu : son sujet, qui l'a prévu et à
 * quelle heure, ses détails, puis le temps qui reste en trois cases dont les
 * chiffres défilent. Il s'anime à l'approche (la cloche bat dans les dix
 * dernières minutes) ; à l'heure, on rejoint l'appel d'un geste. Aux lecteurs
 * d'écran, l'heure fixe.
 */
export function ScheduledCallTicket({
  at,
  by,
  title,
  description,
  voice,
  onCancel,
  onEdit,
  onJoin,
  onCollapse,
}: ScheduledCallTicketProps) {
  const { phase, parts, time } = useCallCountdown(at, { detailed: true })
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isNow = phase === "now"
  const author = by ? ` · prévu par ${by.name.split(" ")[0]}` : ""

  async function cancel() {
    if (!onCancel) return
    setError(null)
    setIsCancelling(true)
    try {
      await onCancel()
    } catch (cancelError) {
      setError(getErrorMessage(cancelError))
      setIsCancelling(false)
    }
  }

  return (
    <ReducedMotionConfig>
      <section
        aria-label={title ? `Appel prévu : ${title}` : "Appel prévu"}
        className={cn(
          "overflow-hidden rounded-2xl border bg-card transition-colors duration-500",
          phase !== "later" && "border-voice/40"
        )}
      >
        <div className="flex items-center gap-3 p-3.5">
          <CallBell phase={phase} />
          <div className="min-w-0 flex-1">
            {/* Avec un sujet, il devient le titre ; « Appel prévu » passe au-dessus. */}
            {title && (
              <p className="text-[0.6875rem] font-semibold tracking-wide text-voice uppercase">
                {isNow ? "C'est l'heure" : "Appel prévu"}
              </p>
            )}
            <p className={cn("font-semibold text-pretty", title ? "text-base leading-snug" : "text-sm")}>
              {title ?? (isNow ? "C'est l'heure de l'appel" : "Appel prévu")}
            </p>
            <p className="truncate text-xs text-muted-foreground first-letter:uppercase">
              <time dateTime={at}>{time}</time>
              {author}
            </p>
          </div>
          {onCollapse && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Réduire le rappel"
              title="Réduire le rappel"
              onClick={onCollapse}
              className="-mt-1 -mr-1.5 size-8 shrink-0 self-start text-muted-foreground"
            >
              <HugeiconsIcon icon={ArrowUp01Icon} size={16} strokeWidth={2} />
            </Button>
          )}
        </div>

        {/* Les détails : écrits, ou à écouter avant l'appel. */}
        {voice ? (
          <div className="px-3.5 pb-3.5">
            <div className="rounded-xl bg-muted/50 p-2.5">
              <VoiceNotePlayer note={voice} label={title ? `Détails vocaux de « ${title} »` : "Détails vocaux de l'appel"} />
            </div>
          </div>
        ) : (
          description && <CallDescription text={description} />
        )}

        {/* La perforation du billet : un pointillé, et une encoche de chaque côté. */}
        <div aria-hidden className="relative mx-3.5 border-t border-dashed">
          <span className="absolute top-0 -left-6 size-5 -translate-y-1/2 rounded-full border bg-background" />
          <span className="absolute top-0 -right-6 size-5 -translate-y-1/2 rounded-full border bg-background" />
        </div>

        <div aria-hidden className="flex items-start justify-center gap-2 px-3.5 pt-3 pb-3.5">
          {parts.map((part) => (
            <CountdownCase key={part.unit} part={part} isUrgent={phase !== "later"} />
          ))}
        </div>

        {error && (
          <p role="alert" className="px-3.5 pb-3 text-center text-xs text-destructive">
            {error}
          </p>
        )}

        {(onCancel || onEdit || (isNow && onJoin)) && (
          <div className="flex gap-2 border-t bg-muted/30 p-2.5">
            {onCancel && !isNow && (
              <Button
                variant="ghost"
                size="sm"
                disabled={isCancelling}
                onClick={() => setIsConfirmOpen(true)}
                className="flex-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                Annuler l&apos;appel
              </Button>
            )}
            {onEdit && !isNow && (
              <Button variant="outline" size="sm" disabled={isCancelling} onClick={onEdit} className="flex-1">
                Modifier
              </Button>
            )}
            {isNow && onJoin && (
              <Button size="sm" onClick={onJoin} className="flex-1 gap-1.5 bg-voice text-voice-foreground hover:bg-voice/90">
                <HugeiconsIcon icon={HeadsetIcon} size={16} strokeWidth={2} aria-hidden />
                Rejoindre l&apos;appel
              </Button>
            )}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title="Annuler l'appel prévu ?"
        description={`Il ne sonnera pas ${time}. Les membres du groupe sauront qu'il est annulé.`}
        confirmLabel="Annuler l'appel"
        onConfirm={() => void cancel()}
      />
    </ReducedMotionConfig>
  )
}

/** La cloche de l'appel : calme, elle bat dans les dix dernières minutes, et sonne à l'heure. */
function CallBell({ phase }: { phase: CallPhase }) {
  return (
    <span aria-hidden className="relative grid size-11 shrink-0 place-items-center">
      {phase !== "later" && (
        <span className="absolute inset-0 rounded-2xl bg-voice/40 motion-safe:animate-voice-breathe" />
      )}
      <span
        className={cn(
          "relative grid size-full place-items-center rounded-2xl transition-colors duration-500",
          phase === "later" ? "bg-voice/12 text-voice" : "bg-voice text-voice-foreground"
        )}
      >
        <HugeiconsIcon icon={CallRinging02Icon} size={22} strokeWidth={2} />
      </span>
    </span>
  )
}

/** Une case du compte à rebours : son chiffre défile quand il change, son unité dessous. */
function CountdownCase({ part, isUrgent }: { part: CountdownPart; isUrgent: boolean }) {
  const swap = useTempoTransition(transition.swap)

  return (
    <span className="flex w-16 flex-col items-center gap-1">
      <span
        className={cn(
          "relative grid h-12 w-full place-items-center overflow-hidden rounded-xl text-2xl font-semibold tabular-nums transition-colors duration-500",
          isUrgent ? "bg-voice/12 text-voice" : "bg-muted text-foreground"
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={part.value}
            initial={{ y: "-70%", opacity: 0 }}
            animate={{ y: 0, opacity: 1, transition: swap }}
            exit={{ y: "70%", opacity: 0, transition: swap }}
          >
            {String(part.value).padStart(2, "0")}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
        {UNIT_LABELS[part.unit]}
      </span>
    </span>
  )
}

/** Au-delà, les détails se replient sur quelques lignes, avec « Lire la suite ». */
const LONG_DESCRIPTION = 160

/** Les détails de l'appel, tels qu'ils ont été écrits (retours à la ligne compris). */
function CallDescription({ text }: { text: string }) {
  const [isExpanded, setIsExpanded] = useState(false)
  const isLong = text.length > LONG_DESCRIPTION || text.split("\n").length > 3

  return (
    <div className="px-3.5 pb-3.5">
      <p
        className={cn(
          "rounded-xl bg-muted/50 px-3 py-2.5 text-sm text-pretty whitespace-pre-line text-foreground/85",
          isLong && !isExpanded && "line-clamp-3"
        )}
      >
        {text}
      </p>
      {isLong && (
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((expanded) => !expanded)}
          className="mt-1 rounded-md px-1 text-xs font-medium text-voice outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {isExpanded ? "Réduire" : "Lire la suite"}
        </button>
      )}
    </div>
  )
}
