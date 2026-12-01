"use client"

import { useId, useState } from "react"
import { ArrowDown01Icon, HourglassIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Reveal } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useLifetimeCountdown } from "../../hooks/use-lifetime-countdown"
import { useNow } from "../../hooks/use-now"
import {
  defaultCustomLifetime,
  formatDissolution,
  lifetimeChoices,
  lifetimeError,
  lifetimePhase,
  type LifetimePhase,
} from "../../lib/group-lifetime"
import type { GroupSummary } from "../../types"
import { LIFETIME_PHASE_CLASS } from "../lifetime-countdown"
import { LifetimeCustomFields } from "../lifetime-custom-fields"
import { LIFETIME_ICONS } from "../lifetime-icons"
import { SettingLinkRow, SettingsCard } from "./group-permissions"
import { type RunAction, ViewHeader } from "./shared"

/** « Se dissout demain à 06:00 », ou ce qu'il advient d'un groupe qui dure. */
function describeLifetime(group: GroupSummary, now: Date) {
  return group.expiresAt
    ? `Se dissout ${formatDissolution(new Date(group.expiresAt), now)}`
    : "Dure tant que vous le gardez"
}

/** Propriétaire : la durée du groupe, parmi ses réglages ; elle ouvre son écran. */
export function GroupLifetimeRow({ group, onClick }: { group: GroupSummary; onClick: () => void }) {
  const now = new Date(useNow())
  const end = group.expiresAt ? new Date(group.expiresAt) : null
  // Qui dure reste neutre ; éphémère, la couleur de la voix ; sa dernière heure, l'alerte.
  const tone = !end ? "default" : lifetimePhase(end.getTime() - now.getTime()) === "calm" ? "voice" : "warning"

  return (
    <SettingLinkRow
      icon={end ? HourglassIcon : LIFETIME_ICONS.forever}
      label="Durée du groupe"
      hint={describeLifetime(group, now)}
      tone={tone}
      onClick={onClick}
    />
  )
}

/** Le fond de la carte suit l'urgence, comme la couleur du compte à rebours. */
const CARD_PHASE_CLASS: Record<LifetimePhase, string> = {
  calm: "border-voice/20 bg-voice/5",
  soon: "border-amber-500/30 bg-amber-500/8",
  final: "border-destructive/30 bg-destructive/8",
}

/**
 * Groupe éphémère : le temps qui lui reste, en grand, en tête de sa fiche
 * (« 4 h 5 min », puis « 12:05 » à la seconde), et la date fixe de sa fin.
 * Le propriétaire peut la modifier d'ici.
 */
export function GroupCountdownCard({ expiresAt, onEdit }: { expiresAt: string; onEdit?: () => void }) {
  const { phase, isOver, countdown, endsAt } = useLifetimeCountdown(expiresAt)

  return (
    <section
      aria-label="Groupe éphémère"
      className={cn("flex items-center gap-3 rounded-2xl border p-3.5 transition-colors duration-500", CARD_PHASE_CLASS[phase])}
    >
      <span
        aria-hidden
        className={cn("grid size-11 shrink-0 place-items-center rounded-xl bg-background/70", LIFETIME_PHASE_CLASS[phase])}
      >
        <HugeiconsIcon icon={HourglassIcon} size={22} strokeWidth={2} className={cn(phase === "final" && "animate-hourglass")} />
      </span>
      <div className="min-w-0 flex-1">
        {/* À l'écran, la seconde qui passe ; aux lecteurs d'écran, la date fixe. */}
        <p className="sr-only">{isOver ? "Le groupe se dissout" : `Se dissout ${endsAt}, avec sa conversation et ses messages`}</p>
        <div aria-hidden>
          <p className="text-xs text-muted-foreground">{isOver ? "Le groupe se dissout…" : "Se dissout dans"}</p>
          <p className={cn("text-2xl leading-tight font-semibold tabular-nums transition-colors duration-500", LIFETIME_PHASE_CLASS[phase])}>
            {countdown}
          </p>
          <p className="truncate text-xs text-muted-foreground first-letter:uppercase">
            {endsAt}, avec ses messages
          </p>
        </div>
      </div>
      {onEdit && (
        <Button variant="outline" size="sm" onClick={onEdit} className="shrink-0">
          Modifier
        </Button>
      )}
    </section>
  )
}

interface GroupLifetimeViewProps {
  group: GroupSummary
  run: RunAction
  error: React.ReactNode
  onChange: (expiresAt: Date | null) => Promise<void>
  onBack: () => void
}

/**
 * Propriétaire : prolonger la soirée, l'écourter, rendre le groupe éphémère,
 * ou le garder. Un geste suffit pour les durées toutes faites ; au
 * calendrier, la date se valide d'un bouton. La nouvelle échéance
 * s'applique aussitôt, pour tous les membres.
 */
export function GroupLifetimeView({ group, run, error, onChange, onBack }: GroupLifetimeViewProps) {
  const now = new Date(useNow())
  const [isSaving, setIsSaving] = useState(false)
  const customPanelId = useId()
  const [isCustomOpen, setIsCustomOpen] = useState(false)
  // Au calendrier, on part de l'échéance actuelle : la décaler d'une heure est immédiat.
  const [customDate, setCustomDate] = useState(() =>
    group.expiresAt ? new Date(group.expiresAt) : defaultCustomLifetime(now)
  )
  const isCustomValid = lifetimeError(customDate, now) === null

  async function save(expiresAt: Date | null) {
    setIsSaving(true)
    const saved = await run(() => onChange(expiresAt))
    setIsSaving(false)
    if (saved) onBack()
  }

  return (
    <>
      <ViewHeader title="Durée du groupe" description={describeLifetime(group, now)} onBack={onBack} />
      <p className="px-1 text-sm text-pretty text-muted-foreground">
        À la date choisie, le groupe disparaît pour tous, avec sa conversation et ses messages : le même esprit que
        les messages éphémères.
      </p>
      {error}

      <SettingsCard label="Durée du groupe">
        {lifetimeChoices(now).map((choice) => (
          <LifetimeRow
            key={choice.id}
            icon={LIFETIME_ICONS[choice.id]}
            title={choice.title}
            hint={formatDissolution(choice.date, now)}
            disabled={isSaving}
            onClick={() => void save(choice.date)}
          />
        ))}
        <LifetimeRow
          icon={LIFETIME_ICONS.custom}
          title="Choisir le jour et l'heure"
          hint="Jusqu'à 30 jours"
          disabled={isSaving}
          aria-expanded={isCustomOpen}
          aria-controls={customPanelId}
          onClick={() => setIsCustomOpen((open) => !open)}
          trailing={
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              size={16}
              strokeWidth={2}
              aria-hidden
              className={cn("shrink-0 text-muted-foreground transition-transform duration-200", isCustomOpen && "rotate-180")}
            />
          }
        />
      </SettingsCard>

      {/* Au jour et à la minute près, validé d'un bouton. */}
      <Reveal show={isCustomOpen} gap={20}>
        <div id={customPanelId} className="flex flex-col gap-3 rounded-2xl border bg-card p-3">
          <LifetimeCustomFields value={customDate} onChange={setCustomDate} now={now} />
          <Button disabled={!isCustomValid || isSaving} onClick={() => void save(customDate)} className="h-11">
            Se dissoudre à cette date
          </Button>
        </div>
      </Reveal>

      {group.expiresAt && (
        <SettingsCard label="Garder le groupe">
          <LifetimeRow
            icon={LIFETIME_ICONS.forever}
            title="Garder le groupe"
            hint="Il ne se dissoudra pas"
            tone="neutral"
            disabled={isSaving}
            onClick={() => void save(null)}
          />
        </SettingsCard>
      )}
    </>
  )
}

interface LifetimeRowProps extends Omit<React.ComponentProps<"button">, "title"> {
  icon: IconSvgElement
  title: string
  hint: string
  /** `neutral` : une action qui n'est pas une durée (garder le groupe). */
  tone?: "voice" | "neutral"
  trailing?: React.ReactNode
}

/** Une durée à choisir : son symbole, son nom, et quand le groupe se dissoudrait. */
function LifetimeRow({ icon, title, hint, tone = "voice", trailing, className, ...props }: LifetimeRowProps) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-15 w-full items-center gap-3 px-3.5 py-3 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/60 disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl",
          tone === "voice" ? "bg-voice/12 text-voice" : "bg-muted text-foreground/70"
        )}
      >
        <HugeiconsIcon icon={icon} size={18} strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground tabular-nums">{hint}</span>
      </span>
      {trailing}
    </button>
  )
}
