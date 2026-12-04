"use client"

import { useState } from "react"
import { ArrowRight01Icon, PodcastIcon, RewindIcon, Tap01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { ActionSheet } from "@/components/action-sheet"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { canSpeak, readAnnouncePreference, storeAnnouncePreference } from "@/lib/speech"
import { cn } from "@/lib/utils"
import { formatPodcastPlan } from "../lib/podcast"
import { useVoicePlayback } from "./voice-playback"

/**
 * Le mode podcast est-il proposé ici, et est-il en cours ? Absent en mode
 * simplifié, et tant qu'il n'y a pas au moins deux vocaux.
 */
export function usePodcastAction() {
  const { podcast, isPodcast, isChoosingPodcastStart } = useVoicePlayback()
  const isSimple = useSimpleMode()
  return { isAvailable: !isSimple && podcast !== null, isActive: isPodcast || isChoosingPodcastStart }
}

interface PodcastSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Le mode podcast d'un groupe : toute la conversation écoutée d'une traite,
 * ses vocaux et ceux des autres, dans l'ordre, chaque voix annoncée — on
 * rattrape la discussion comme un épisode, pendant un trajet.
 *
 * On choisit d'où partir : les vocaux pas encore écoutés, le début, ou un
 * vocal précis — choisi dans la conversation elle-même, qui passe en mode
 * « Commencer ici » (`PodcastStartBanner`, `PodcastStartTarget`). Et si les
 * noms sont dits à voix haute.
 */
export function PodcastSheet({ open, onOpenChange }: PodcastSheetProps) {
  const { podcast, isPodcast, startPodcast, choosePodcastStart, stop } = useVoicePlayback()
  const [announceNames, setAnnounceNames] = useState(readAnnouncePreference)

  // On rattrape d'abord ce qu'on n'a pas entendu ; le début reste à un geste.
  const catchUp = podcast?.unheard ?? null

  function run(action: () => void) {
    onOpenChange(false)
    action()
  }

  function changeAnnounceNames(enabled: boolean) {
    setAnnounceNames(enabled)
    storeAnnouncePreference(enabled)
  }

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      accent="read"
      icon={<HugeiconsIcon icon={PodcastIcon} size={20} strokeWidth={2} />}
      title="Mode podcast"
      description="Toute la conversation d’une traite, dans l’ordre, chaque voix annoncée. Idéal pendant un trajet."
    >
      {isPodcast ? (
        <Button variant="outline" onClick={() => run(stop)} className="h-12 w-full rounded-full text-base">
          Arrêter l’épisode
        </Button>
      ) : (
        podcast && (
          <div className="flex flex-col gap-1.5">
            <StartChoice
              isPrimary
              icon={PodcastIcon}
              label={catchUp ? "Rattraper" : "Tout écouter"}
              detail={formatPodcastPlan(catchUp ?? podcast.beginning)}
              onClick={() => run(() => startPodcast(catchUp ? "unheard" : "beginning"))}
            />
            {catchUp && (
              <StartChoice
                icon={RewindIcon}
                label="Depuis le début"
                detail={formatPodcastPlan(podcast.beginning)}
                onClick={() => run(() => startPodcast("beginning"))}
              />
            )}
            {/* Un vocal précis : on le choisit dans la conversation, quel que soit leur nombre. */}
            <StartChoice
              icon={Tap01Icon}
              label="Choisir le vocal de départ"
              trailingIcon={ArrowRight01Icon}
              onClick={() => run(choosePodcastStart)}
            />
          </div>
        )
      )}

      {canSpeak() && (
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-muted/60 px-4 py-3 text-sm">
          <span className="min-w-0">
            <span className="block font-medium">Annoncer les noms</span>
            <span className="block text-xs text-muted-foreground">« Tom, 20 minutes plus tard. »</span>
          </span>
          <Switch checked={announceNames} onCheckedChange={changeAnnounceNames} />
        </label>
      )}
    </ActionSheet>
  )
}

interface StartChoiceProps {
  icon: IconSvgElement
  label: string
  /** « 3 vocaux · 45 s », à droite, plus discret que l'action. */
  detail?: string
  trailingIcon?: IconSvgElement
  /** L'action conseillée : pleine, aux couleurs de l'écoute. */
  isPrimary?: boolean
  onClick: () => void
}

/** Une façon de lancer l'épisode : l'action à gauche, ce qu'elle représente à droite. */
function StartChoice({ icon, label, detail, trailingIcon, isPrimary = false, onClick }: StartChoiceProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "press flex h-12 w-full items-center gap-3 rounded-full px-4 text-left text-sm outline-none transition-colors [--press-scale:0.98] focus-visible:ring-[3px] focus-visible:ring-ring/50",
        isPrimary
          ? "bg-read font-medium text-white shadow-sm shadow-read/30 hover:bg-read/90"
          : "text-foreground hover:bg-muted"
      )}
    >
      <HugeiconsIcon
        icon={icon}
        size={18}
        strokeWidth={2}
        aria-hidden
        className={cn("shrink-0", !isPrimary && "text-muted-foreground")}
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {detail && (
        <span className={cn("shrink-0 text-xs tabular-nums", isPrimary ? "text-white/80" : "text-muted-foreground")}>
          {detail}
        </span>
      )}
      {trailingIcon && (
        <HugeiconsIcon icon={trailingIcon} size={16} strokeWidth={2} aria-hidden className="shrink-0 text-muted-foreground" />
      )}
    </button>
  )
}
