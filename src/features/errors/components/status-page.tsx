"use client"

import { motion, type Variants } from "motion/react"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import {
  blur,
  ReducedMotionConfig,
  spring,
  stagger,
  transition,
  useShouldReduceMotion,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { VoiceHalo, type VoiceHaloTone } from "@/features/chat/components/voice-halo"
import { cn } from "@/lib/utils"

interface StatusPageProps {
  /** Code affiché en grand (« 404 », « 500 ») : son premier zéro devient l'orbe vocal. */
  code?: string
  icon: IconSvgElement
  title: string
  description: string
  /** `voice` : l'orbe respire ; `muted` : en veille (hors ligne). */
  tone?: Extract<VoiceHaloTone, "voice" | "muted">
  /** Les gestes proposés : le plus utile d'abord. */
  actions: React.ReactNode
  /** Sous les gestes, en petit (ex. la référence de l'erreur). */
  footnote?: React.ReactNode
  /** Plein écran (par défaut), ou à la place d'un contenu (ex. à côté de la barre latérale). */
  fullScreen?: boolean
}

/**
 * Page d'état commune (introuvable, erreur, hors ligne), à la signature de
 * l'application : l'orbe vocal qui respire, avec l'icône de la situation,
 * prend la place du zéro du code (« 4◉4 »). Tout entre en cascade : les
 * chiffres se lèvent, l'orbe éclot, puis le titre, la phrase et les gestes.
 * Calme et rassurante : on dit ce qui se passe et quoi faire, sans jargon.
 * Les animations s'effacent si l'appareil demande moins de mouvement.
 */
export function StatusPage({
  code,
  icon,
  title,
  description,
  tone = "voice",
  actions,
  footnote,
  fullScreen = true,
}: StatusPageProps) {
  const rise = useTempoTransition(spring.entrance)
  const item: Variants = {
    hidden: { opacity: 0, y: 14, filter: blur.surface },
    shown: { opacity: 1, y: 0, filter: "blur(0px)", transition: rise },
  }

  return (
    <ReducedMotionConfig>
      <main
        className={cn(
          "relative isolate flex flex-1 flex-col items-center justify-center overflow-hidden px-6 text-center",
          fullScreen
            ? "min-h-dvh pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]"
            : "min-h-full py-12"
        )}
      >
        <Aurora tone={tone} />

        <motion.div
          initial="hidden"
          animate="shown"
          variants={{ shown: { transition: { staggerChildren: stagger.stack * 3, delayChildren: 0.05 } } }}
          className="flex w-full max-w-md flex-col items-center"
        >
          <Emblem code={code} icon={icon} tone={tone} item={item} />

          <motion.h1 variants={item} className="mt-8 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {title}
          </motion.h1>
          <motion.p variants={item} className="mt-2.5 max-w-sm text-sm text-balance text-muted-foreground sm:text-base">
            {description}
          </motion.p>

          <motion.div
            variants={item}
            className="mt-9 flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row sm:justify-center"
          >
            {actions}
          </motion.div>

          {footnote && (
            <motion.div variants={item} className="mt-6 text-xs text-muted-foreground">
              {footnote}
            </motion.div>
          )}
        </motion.div>
      </main>
    </ReducedMotionConfig>
  )
}

/** Classe commune des gestes d'une page d'état : larges au doigt, arrondis. */
export const STATUS_ACTION_CLASS = "h-12 rounded-full px-6 text-base sm:h-11 sm:text-sm"

interface EmblemProps {
  code?: string
  icon: IconSvgElement
  tone: Extract<VoiceHaloTone, "voice" | "muted">
  item: Variants
}

/**
 * Le code, dont le premier zéro est l'orbe vocal ; sans code, l'orbe seul,
 * un peu plus grand. Les chiffres se lèvent un à un, l'orbe éclot.
 */
function Emblem({ code, icon, tone, item }: EmblemProps) {
  const pop = useTempoTransition(spring.pop)
  const orbIndex = code ? code.indexOf("0") : -1
  const orbSize = code ? 92 : 112

  const orb = (
    <motion.span
      key="orb"
      variants={{
        hidden: { opacity: 0, scale: 0.6 },
        shown: { opacity: 1, scale: 1, transition: pop },
      }}
      className="mx-1 inline-grid sm:mx-2"
    >
      <VoiceHalo size={orbSize} tone={tone} isBreathing={tone === "voice"}>
        <HugeiconsIcon icon={icon} size={code ? 34 : 40} strokeWidth={1.8} aria-hidden />
      </VoiceHalo>
    </motion.span>
  )

  if (!code) return orb

  return (
    <motion.div
      aria-hidden
      variants={{ shown: { transition: { staggerChildren: stagger.stack * 2 } } }}
      className="flex items-center select-none"
    >
      {[...code].map((digit, index) =>
        index === orbIndex ? (
          orb
        ) : (
          <motion.span
            key={index}
            variants={item}
            className="bg-linear-to-b from-foreground to-foreground/25 bg-clip-text text-[6.5rem] leading-none font-semibold tracking-tighter text-transparent tabular-nums sm:text-[8.5rem]"
          >
            {digit}
          </motion.span>
        )
      )}
    </motion.div>
  )
}

/**
 * Le fond : deux halos de la couleur de la voix qui dérivent lentement,
 * comme une respiration. Immobiles si l'appareil demande moins de
 * mouvement ; gris et plus discrets hors ligne.
 */
function Aurora({ tone }: { tone: Extract<VoiceHaloTone, "voice" | "muted"> }) {
  const shouldReduceMotion = useShouldReduceMotion()
  const fade = useTempoTransition(transition.overlay)
  const color = tone === "voice" ? "var(--voice)" : "var(--muted-foreground)"
  const drift = (x: number, y: number, duration: number) =>
    shouldReduceMotion
      ? {}
      : {
          animate: { x: [0, x, 0], y: [0, y, 0] },
          transition: { duration, repeat: Infinity, ease: "easeInOut" as const },
        }

  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: fade }}
      className="pointer-events-none absolute inset-0 -z-10"
    >
      <motion.span
        {...drift(40, 24, 18)}
        className="absolute -top-40 left-1/2 size-[36rem] -translate-x-[70%] rounded-full opacity-25 blur-3xl"
        style={{ background: `radial-gradient(circle, color-mix(in oklch, ${color} 55%, transparent), transparent 70%)` }}
      />
      <motion.span
        {...drift(-32, 30, 22)}
        className="absolute top-1/3 left-1/2 size-[28rem] -translate-x-[10%] rounded-full opacity-20 blur-3xl"
        style={{ background: `radial-gradient(circle, color-mix(in oklch, ${color} 45%, transparent), transparent 70%)` }}
      />
    </motion.div>
  )
}
