"use client"

import { useId } from "react"
import { Mic01Icon, TapIcon, TextFontIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { useSimpleMode } from "../hooks/use-simple-mode"
import { simpleModeStore } from "../lib/simple-mode-store"

/** Ce que change le mode, en trois promesses concrètes. */
const PROMISES: readonly { icon: IconSvgElement; text: string; short: string }[] = [
  { icon: Mic01Icon, text: "Grand bouton pour parler", short: "Parler" },
  { icon: TextFontIcon, text: "Textes plus gros", short: "Plus gros" },
  { icon: TapIcon, text: "L'essentiel, nommé en clair", short: "Essentiel" },
]

/**
 * Réglage « Mode simplifié », en tête du profil : toute la carte se touche
 * (une large cible), et la bascule s'applique aussitôt. Mémorisé sur cet
 * appareil : un proche peut l'activer pour la personne qui s'en sert.
 */
export function SimpleModeSettings() {
  const isSimple = useSimpleMode()
  const labelId = useId()
  const descriptionId = useId()

  return (
    <label
      className={cn(
        "press flex cursor-pointer flex-col gap-3 rounded-3xl border bg-card p-3.5 transition-colors [--press-scale:0.99] hover:bg-muted/40 sm:p-4",
        isSimple && "border-voice/40 bg-voice/5 hover:bg-voice/8"
      )}
    >
      <span className="flex items-start gap-3 sm:gap-3.5">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-full bg-voice text-voice-foreground shadow-md shadow-voice/30 sm:size-11"
        >
          <HugeiconsIcon icon={Mic01Icon} size={20} strokeWidth={2} />
        </span>
        <span className="min-w-0 flex-1 space-y-0.5">
          <span id={labelId} className="block font-semibold">
            Mode simplifié
          </span>
          <span id={descriptionId} className="block text-sm text-pretty text-muted-foreground">
            <span className="sm:hidden">Pour un proche peu à l&apos;aise avec l&apos;écrit.</span>
            <span className="hidden sm:inline">
              Pour un proche peu à l&apos;aise avec l&apos;écrit. Mémorisé sur cet appareil.
            </span>
          </span>
        </span>
        <Switch
          checked={isSimple}
          onCheckedChange={simpleModeStore.setEnabled}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
          className="mt-0.5 shrink-0 sm:mt-1"
        />
      </span>

      <ul className="grid grid-cols-3 gap-1.5 border-t pt-3 sm:gap-2.5">
        {PROMISES.map(({ icon, text, short }) => (
          <li
            key={text}
            className="flex flex-col items-center gap-1 rounded-2xl bg-muted/50 px-1.5 py-2 text-center sm:items-start sm:gap-1.5 sm:px-3 sm:py-2.5 sm:text-left"
          >
            <HugeiconsIcon icon={icon} size={16} strokeWidth={2} aria-hidden className="shrink-0 text-voice" />
            <span className="text-[11px] leading-snug text-pretty sm:hidden">{short}</span>
            <span className="hidden text-sm text-pretty sm:block">{text}</span>
          </li>
        ))}
      </ul>
    </label>
  )
}
