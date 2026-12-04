"use client"

import { useState } from "react"
import { PodcastIcon, RewindIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { canSpeak, readAnnouncePreference, storeAnnouncePreference } from "@/lib/speech"
import { cn } from "@/lib/utils"
import { type PodcastPlan, type PodcastStart, useVoicePlayback } from "./voice-playback"

/** « 12 vocaux · 4 min », « 2 vocaux · moins d'1 min ». */
function describePlan({ count, listenMs }: PodcastPlan) {
  const minutes = Math.round(listenMs / 60_000)
  const length = minutes < 1 ? "moins d'1 min" : `${minutes} min`
  return `${count === 1 ? "1 vocal" : `${count} vocaux`} · ${length}`
}

/**
 * Le mode podcast, depuis l'en-tête d'un groupe : toute la conversation
 * écoutée d'une traite, ses vocaux et ceux des autres, dans l'ordre, chaque
 * voix annoncée — on rattrape la discussion comme un épisode, pendant un trajet.
 *
 * On choisit d'où partir (les vocaux pas encore écoutés, ou le début) et si
 * les noms sont dits à voix haute. Absent en mode simplifié, et tant qu'il n'y
 * a pas au moins deux vocaux.
 */
export function PodcastButton() {
  const { podcast, isPodcast, startPodcast, stop } = useVoicePlayback()
  const isSimple = useSimpleMode()
  const [isOpen, setIsOpen] = useState(false)
  const [announceNames, setAnnounceNames] = useState(readAnnouncePreference)

  if (isSimple || !podcast) return null

  function start(from: PodcastStart) {
    setIsOpen(false)
    startPodcast(from)
  }

  function stopEpisode() {
    setIsOpen(false)
    stop()
  }

  function changeAnnounceNames(enabled: boolean) {
    setAnnounceNames(enabled)
    storeAnnouncePreference(enabled)
  }

  // On rattrape d'abord ce qu'on n'a pas entendu ; le début reste à un geste.
  const catchUp = podcast.unheard

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        aria-label={isPodcast ? "Mode podcast en cours" : "Écouter la conversation en podcast"}
        title="Mode podcast : toute la conversation, d'une traite"
        className={cn(
          "grid size-10 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-popup-open:bg-muted data-popup-open:text-read sm:size-9",
          isPodcast && "text-read"
        )}
      >
        <HugeiconsIcon icon={PodcastIcon} size={20} strokeWidth={1.8} />
      </PopoverTrigger>

      <PopoverContent align="end" className="w-76 rounded-2xl p-3.5 shadow-lg">
        <div className="flex flex-col gap-3.5">
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-read/12 text-read">
              <HugeiconsIcon icon={PodcastIcon} size={18} strokeWidth={2} />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold">Mode podcast</p>
              <p className="text-xs text-pretty text-muted-foreground">
                Toute la conversation d’une traite, dans l’ordre, chaque voix annoncée. Idéal pendant un trajet.
              </p>
            </div>
          </div>

          {isPodcast ? (
            <Button variant="outline" onClick={stopEpisode} className="h-10 w-full rounded-full">
              Arrêter l’épisode
            </Button>
          ) : (
            <div className="flex flex-col gap-2">
              <Button
                onClick={() => start(catchUp ? "unheard" : "beginning")}
                className="h-10 w-full gap-2 rounded-full bg-read text-white hover:bg-read/90"
              >
                <HugeiconsIcon icon={PodcastIcon} size={16} strokeWidth={2} aria-hidden />
                <span className="truncate">
                  {catchUp ? "Rattraper" : "Écouter l’épisode"} · {describePlan(catchUp ?? podcast.beginning)}
                </span>
              </Button>
              {catchUp && (
                <Button variant="ghost" onClick={() => start("beginning")} className="h-9 w-full gap-2 rounded-full text-muted-foreground">
                  <HugeiconsIcon icon={RewindIcon} size={15} strokeWidth={2} aria-hidden />
                  <span className="truncate">Depuis le début · {describePlan(podcast.beginning)}</span>
                </Button>
              )}
            </div>
          )}

          {canSpeak() && (
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="block font-medium">Annoncer les noms</span>
                <span className="block text-xs text-muted-foreground">« Tom, 20 minutes plus tard. »</span>
              </span>
              <Switch checked={announceNames} onCheckedChange={changeAnnounceNames} />
            </label>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
