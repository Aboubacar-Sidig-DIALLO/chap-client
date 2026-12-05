"use client"

import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { Mic } from "@/components/animate-ui/icons/hugeicons/mic"
import { VoiceHalo } from "@/features/chat/components/voice-halo"
import { APP_NAME } from "@/lib/config"
import { PAGE_ENTRANCE } from "@/lib/motion"
import { cn } from "@/lib/utils"

interface SplashScreenProps {
  className?: string
  /** Libellé lu par les lecteurs d'écran pendant l'attente. */
  label?: string
}

/**
 * Écran de lancement mobile : signature voix, nom de l'app, entrée douce.
 * Réservé au téléphone (PWA / navigateur) ; le bureau garde un indicateur discret.
 */
export function SplashScreen({ className, label = "Chargement…" }: SplashScreenProps) {
  return (
    <div
      role="status"
      aria-busy
      aria-live="polite"
      className={cn(
        "relative flex min-h-dvh flex-1 flex-col items-center justify-center overflow-hidden",
        "bg-[radial-gradient(70%_55%_at_50%_42%,color-mix(in_oklch,var(--voice)_12%,transparent),transparent_72%)]",
        "px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]",
        className
      )}
    >
      <Effect {...PAGE_ENTRANCE} className="flex flex-col items-center gap-7 text-center">
        <VoiceHalo size={96} tone="voice" isBreathing className="my-1">
          <Mic size={40} animate="wiggle" animateOnHover="wiggle" />
        </VoiceHalo>
        <div className="space-y-2">
          <p className="text-3xl font-semibold tracking-tight">{APP_NAME}</p>
          <p className="text-sm text-balance text-muted-foreground">Messagerie instantanée</p>
        </div>
      </Effect>
      <span className="sr-only">{label}</span>
    </div>
  )
}
