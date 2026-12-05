"use client"

import { useState } from "react"
import { ArrowRight01Icon, Clock01Icon, SlidersHorizontalIcon, Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ActionSheet } from "@/components/action-sheet"
import { SchedulePicker } from "@/features/scheduled/components/schedule-picker"
import { useSchedule } from "@/features/scheduled/components/schedule-provider"
import { formatScheduledAt } from "@/features/scheduled/lib/schedule-time"
import { useNow } from "@/features/social/hooks/use-now"
import { cn } from "@/lib/utils"
import { SEND_OPTION_SOLID_CLASS, type SendOption } from "./send-options"

interface ComposerOptionsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Reçoit le focus à la fermeture (le champ de saisie) ; à défaut, le bouton lui-même. */
  finalFocus?: React.RefObject<HTMLElement | null>
  options: SendOption[]
  /** L'orbe complète le vocal précédent : les options ne s'y appliqueraient pas, le temps qu'il le fasse. */
  areOptionsLocked?: boolean
  /** Classes du bouton (taille, fond), selon qu'il est à côté de l'orbe ou dans le champ. */
  className?: string
  disabled?: boolean
  /**
   * Sans le bouton : le parent ouvre la feuille (`onOpenChange(true)`),
   * ex. capsule Expanding du dock vocal desktop.
   */
  hideTrigger?: boolean
}

/**
 * Les options du prochain envoi (vue unique, important, écouter ensemble,
 * programmer), derrière un seul bouton : une feuille où chaque choix est
 * nommé et expliqué, au lieu d'une rangée d'icônes à deviner. Une option
 * choisie, la feuille se ferme : la pastille au-dessus de la saisie (et
 * l'orbe) en gardent la trace.
 */
export function ComposerOptions({
  open,
  onOpenChange,
  finalFocus,
  options,
  areOptionsLocked = false,
  className,
  disabled,
  hideTrigger = false,
}: ComposerOptionsProps) {
  const schedule = useSchedule()
  const [step, setStep] = useState<"options" | "schedule">("options")
  const armedCount = options.filter((option) => option.pressed).length + (schedule.armedAt ? 1 : 0)

  function close(action: () => void) {
    onOpenChange(false)
    action()
  }

  function openOptions() {
    setStep("options")
    onOpenChange(true)
  }

  return (
    <>
      {!hideTrigger ? (
        <button
          type="button"
          onClick={openOptions}
          disabled={disabled || areOptionsLocked}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={
            armedCount > 0
              ? `Options d'envoi (${armedCount} active${armedCount > 1 ? "s" : ""})`
              : "Options d'envoi : usage unique, important, programmer…"
          }
          // Survol d'un bouton verrouillé : la raison, en bulle.
          title={areOptionsLocked ? "Disponible dans quelques secondes : l'orbe complète votre vocal" : "Options d'envoi"}
          className={cn(
            "press relative grid shrink-0 place-items-center rounded-full outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
            className
          )}
        >
          <HugeiconsIcon icon={SlidersHorizontalIcon} size={18} strokeWidth={2} />
          {/* Des options armées : leur nombre, pour ne pas les oublier. */}
          {armedCount > 0 && (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 grid size-4.5 place-items-center rounded-full bg-foreground text-[10px] leading-none font-semibold text-background ring-2 ring-background"
            >
              {armedCount}
            </span>
          )}
        </button>
      ) : null}

      {/* Une seule feuille, deux étapes : l'heure d'envoi s'y choisit sans la refermer. */}
      <ActionSheet
        open={open}
        onOpenChange={(next) => {
          if (next) setStep("options")
          onOpenChange(next)
        }}
        finalFocus={finalFocus}
        {...(step === "schedule"
          ? {
              onBack: () => setStep("options"),
              title: "Programmer l’envoi",
              description: "Le prochain message partira tout seul à l’heure choisie, même si vous n’êtes plus là.",
            }
          : {
              accent: "neutral" as const,
              icon: <HugeiconsIcon icon={SlidersHorizontalIcon} size={20} strokeWidth={2} />,
              title: "Options d’envoi",
              description: "Elles s’appliquent à votre prochain message : texte, vocal ou fichier.",
            })}
      >
        {step === "schedule" ? (
          <div className="-mx-3">
            <SchedulePicker
              armedAt={schedule.armedAt}
              onPick={(date) => close(() => schedule.arm(date))}
              onDisarm={() => close(schedule.disarm)}
            />
          </div>
        ) : (
          <div className="-mx-2 flex flex-col gap-1">
            {options.map((option) => (
              <OptionRow key={option.id} option={option} onDone={() => onOpenChange(false)} />
            ))}
            <ScheduleRow armedAt={schedule.armedAt} onClick={() => setStep("schedule")} />
          </div>
        )}
      </ActionSheet>
    </>
  )
}

const ROW_CLASS =
  "press flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 py-2 text-left outline-none transition-colors [--press-scale:0.98] hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"

/** Une option du prochain envoi : la toucher l'arme (ou la retire), puis la feuille se ferme. */
function OptionRow({ option, onDone }: { option: SendOption; onDone: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={option.pressed}
      onClick={() => {
        option.onPressedChange(!option.pressed)
        onDone()
      }}
      className={ROW_CLASS}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full transition-colors [&_svg]:size-5",
          option.pressed ? SEND_OPTION_SOLID_CLASS[option.tone] : "bg-muted text-foreground"
        )}
      >
        {option.icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium">{option.label}</span>
        <span className="text-xs text-pretty text-muted-foreground">{option.description}</span>
      </span>
      <Check isChecked={option.pressed} />
    </button>
  )
}

function ScheduleRow({ armedAt, onClick }: { armedAt: Date | null; onClick: () => void }) {
  const now = useNow()

  return (
    <button type="button" onClick={onClick} className={ROW_CLASS}>
      <span
        aria-hidden
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full transition-colors",
          armedAt ? SEND_OPTION_SOLID_CLASS.voice : "bg-muted text-foreground"
        )}
      >
        <HugeiconsIcon icon={Clock01Icon} size={20} strokeWidth={1.8} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium">Programmer l’envoi</span>
        <span className={cn("truncate text-xs", armedAt ? "text-voice" : "text-muted-foreground")}>
          {armedAt ? `Prévu ${formatScheduledAt(armedAt, new Date(now))}` : "Il partira à l’heure choisie"}
        </span>
      </span>
      <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} aria-hidden className="shrink-0 text-muted-foreground" />
    </button>
  )
}

/** Coche ronde, pleine quand l'option est armée. */
function Check({ isChecked }: { isChecked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors",
        isChecked ? "border-foreground bg-foreground text-background" : "border-border"
      )}
    >
      {isChecked && <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={3} />}
    </span>
  )
}
