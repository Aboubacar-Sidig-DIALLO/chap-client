"use client"

import { useId } from "react"
import { Mic01Icon, TapIcon, TextFontIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { useSimpleMode } from "../hooks/use-simple-mode"
import { simpleModeStore } from "../lib/simple-mode-store"

/** Ce que change le mode, en trois promesses concrètes. */
const PROMISES: readonly { icon: IconSvgElement; text: string }[] = [
  { icon: Mic01Icon, text: "Grand bouton pour parler" },
  { icon: TextFontIcon, text: "Textes plus gros" },
  { icon: TapIcon, text: "L'essentiel en clair" },
]

/**
 * Réglage « Mode simplifié », en tête du profil : une ligne compacte qui se
 * touche entièrement (une large cible), et la bascule s'applique aussitôt.
 * Sur grand écran, ce que change le mode s'affiche en pastilles, dans
 * l'espace libre. Mémorisé sur cet appareil : un proche peut l'activer pour
 * la personne qui s'en sert.
 */
export function SimpleModeSettings() {
  const isSimple = useSimpleMode()
  const labelId = useId()
  const descriptionId = useId()

  return (
    <label
      className={cn(
        "press flex cursor-pointer items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 transition-colors [--press-scale:0.995] hover:bg-muted/40 sm:px-4",
        isSimple && "border-voice/40 bg-voice/5 hover:bg-voice/8"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full transition-colors",
          isSimple ? "bg-voice text-voice-foreground shadow-sm shadow-voice/30" : "bg-voice/10 text-voice"
        )}
      >
        <HugeiconsIcon icon={Mic01Icon} size={18} strokeWidth={2} />
      </span>

      <span className="min-w-0 flex-1">
        <span id={labelId} className="block text-sm font-semibold">
          Mode simplifié
        </span>
        <span id={descriptionId} className="block truncate text-xs text-muted-foreground">
          Pour un proche peu à l&apos;aise avec l&apos;écrit
          <span className="hidden sm:inline"> · mémorisé sur cet appareil</span>
        </span>
      </span>

      <ul aria-label="Ce que change le mode" className="hidden shrink-0 items-center gap-1.5 lg:flex">
        {PROMISES.map(({ icon, text }) => (
          <li
            key={text}
            className="flex items-center gap-1.5 rounded-full bg-muted/60 px-2.5 py-1 text-xs text-muted-foreground"
          >
            <HugeiconsIcon icon={icon} size={13} strokeWidth={2} aria-hidden className="text-voice" />
            {text}
          </li>
        ))}
      </ul>

      <Switch
        checked={isSimple}
        onCheckedChange={simpleModeStore.setEnabled}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        className="ml-1 shrink-0"
      />
    </label>
  )
}
