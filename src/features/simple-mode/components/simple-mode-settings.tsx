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
  { icon: Mic01Icon, text: "Un grand bouton pour parler : touchez, parlez, touchez encore pour envoyer." },
  { icon: TextFontIcon, text: "Des textes plus gros et plus contrastés." },
  { icon: TapIcon, text: "L'essentiel seulement, avec des boutons nommés en toutes lettres." },
]

/**
 * Réglage « Mode simplifié », en tête du profil : toute la carte se touche
 * (une large cible), et la bascule s'applique aussitôt, en fondu. Mémorisé
 * sur cet appareil : un proche peut l'activer pour la personne qui s'en sert.
 */
export function SimpleModeSettings() {
  const isSimple = useSimpleMode()
  const labelId = useId()
  const descriptionId = useId()

  return (
    <label
      className={cn(
        "press flex cursor-pointer flex-col gap-4 rounded-3xl border bg-card p-4 transition-colors [--press-scale:0.99] hover:bg-muted/40 sm:p-5",
        isSimple && "border-voice/40 bg-voice/5 hover:bg-voice/8"
      )}
    >
      <span className="flex items-start gap-4">
        {/* Un petit orbe : la signature du mode, reconnaissable d'un coup d'œil. */}
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-full bg-voice text-voice-foreground shadow-md shadow-voice/30"
        >
          <HugeiconsIcon icon={Mic01Icon} size={24} strokeWidth={2} />
        </span>
        <span className="min-w-0 flex-1 space-y-1">
          <span id={labelId} className="block font-semibold">
            Mode simplifié
          </span>
          <span id={descriptionId} className="block text-sm text-pretty text-muted-foreground">
            Pour un proche peu à l&apos;aise avec l&apos;écrit ou les écrans. Mémorisé sur cet appareil.
          </span>
        </span>
        <Switch
          checked={isSimple}
          onCheckedChange={simpleModeStore.setEnabled}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
          className="mt-1"
        />
      </span>

      <ul className="flex flex-col gap-2.5 border-t pt-4">
        {PROMISES.map(({ icon, text }) => (
          <li key={text} className="flex items-start gap-3 text-sm text-pretty">
            <HugeiconsIcon icon={icon} size={18} strokeWidth={2} aria-hidden className="mt-px shrink-0 text-voice" />
            {text}
          </li>
        ))}
      </ul>
    </label>
  )
}
