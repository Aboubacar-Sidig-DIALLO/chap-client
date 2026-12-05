"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import { TimeNotice } from "@/features/social/components/time-notice"
import { LIFETIME_ICONS } from "@/features/social/components/lifetime-icons"
import { useNow } from "@/features/social/hooks/use-now"
import {
  formatDissolution,
  friendshipLifetimeChoices,
  type FriendshipLifetimeChoiceId,
} from "@/features/social/lib/group-lifetime"

/** La durée choisie : `lasting`, amis pour de bon ; sinon tempo, jusqu'à `expiresAt` (ISO 8601). */
export type FriendshipLifetime =
  | { id: "lasting"; expiresAt: null }
  | { id: FriendshipLifetimeChoiceId; expiresAt: string }

export const LASTING_FRIENDSHIP: FriendshipLifetime = { id: "lasting", expiresAt: null }

interface FriendshipLifetimeChipsProps {
  value: FriendshipLifetime
  onChange: (value: FriendshipLifetime) => void
}

/**
 * Amis pour de bon, ou tempo (ce soir, 24 h, le week-end) : des
 * pastilles d'un geste, avec la règle du jeu en une phrase dessous. De vrais
 * boutons radio : flèches du clavier et lecteurs d'écran fonctionnent d'office.
 */
export function FriendshipLifetimeChips({ value, onChange }: FriendshipLifetimeChipsProps) {
  const now = new Date(useNow(60_000))
  const choices = friendshipLifetimeChoices(now)
  const isTempo = value.expiresAt !== null
  // Sans durée choisie, la phrase tempo garde sa place, avec la première date proposée.
  const tempoEnd = value.expiresAt ? new Date(value.expiresAt) : (choices[0]?.date ?? now)

  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="sr-only">Durée de l&apos;amitié</legend>
      <div className="flex flex-wrap justify-center gap-1.5">
        <Chip
          icon="forever"
          label="Toujours"
          checked={value.id === "lasting"}
          onSelect={() => onChange(LASTING_FRIENDSHIP)}
        />
        {choices.map((choice) => (
          <Chip
            key={choice.id}
            icon={choice.id}
            label={choice.label}
            checked={value.id === choice.id}
            // La date est fixée au choix : le lien promet exactement ce qu'il affiche.
            onSelect={() => onChange({ id: choice.id, expiresAt: choice.date.toISOString() })}
          />
        ))}
      </div>
      {/* Les deux phrases dans la même case : la plus haute fixe la hauteur, la
          feuille ne saute pas d'un choix à l'autre. */}
      <div className="grid *:col-start-1 *:row-start-1">
        <div aria-hidden={!isTempo} className={cn(!isTempo && "invisible")}>
          <TimeNotice tone="info">
            Amis jusqu&apos;à {formatDissolution(tempoEnd, now)}. Gardé par vous deux, le lien dure ; sinon il
            s&apos;efface avec la conversation.
          </TimeNotice>
        </div>
        {!isTempo && (
          <div className="flex items-center justify-center">
            <TimeNotice tone="neutral">Amis pour de bon, sans date de fin.</TimeNotice>
          </div>
        )}
      </div>
    </fieldset>
  )
}

function Chip({
  icon,
  label,
  checked,
  onSelect,
}: {
  icon: keyof typeof LIFETIME_ICONS
  label: string
  checked: boolean
  onSelect: () => void
}) {
  return (
    <label className="press flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors select-none [--press-scale:0.96] hover:bg-muted/50 has-checked:border-voice/50 has-checked:bg-voice/8 has-checked:text-voice has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
      <input type="radio" name="friendship-lifetime" className="sr-only" checked={checked} onChange={onSelect} />
      <HugeiconsIcon icon={LIFETIME_ICONS[icon]} size={15} strokeWidth={2} aria-hidden />
      {label}
    </label>
  )
}
