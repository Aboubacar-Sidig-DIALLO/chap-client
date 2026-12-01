"use client"

import { useState } from "react"
import { GlobeIcon, LockKeyIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import type { GroupSummary, GroupVisibility } from "../../types"
import { SettingRow } from "./group-permissions"
import type { RunAction } from "./shared"

const HINTS: Record<GroupVisibility, string> = {
  public: "Trouvable dans la recherche : chacun peut demander à le rejoindre",
  private: "Introuvable : on n'y entre que sur invitation",
}

interface GroupVisibilityRowProps {
  group: GroupSummary
  /** Propriétaire : il bascule la visibilité ; les autres la voient seulement. */
  isOwner: boolean
  run: RunAction
  onChange: (visibility: GroupVisibility) => Promise<void>
}

/**
 * Public ou privé, d'un geste (propriétaire). Repasser en privé efface les
 * demandes en attente : on le dit avant, pas après.
 */
export function GroupVisibilityRow({ group, isOwner, run, onChange }: GroupVisibilityRowProps) {
  const [isSaving, setIsSaving] = useState(false)
  const isPublic = group.visibility === "public"
  const pending = group.joinRequests.length
  // Verrouillé : introuvable quoi qu'il en soit ; le réglage attend le déverrouillage.
  const isLocked = group.lockedAt !== null

  async function toggle(next: boolean) {
    setIsSaving(true)
    await run(() => onChange(next ? "public" : "private"))
    setIsSaving(false)
  }

  if (!isOwner) {
    return (
      <p className="-mx-1 flex items-center gap-2 px-1 text-sm text-muted-foreground">
        <HugeiconsIcon icon={isPublic ? GlobeIcon : LockKeyIcon} size={15} strokeWidth={2} aria-hidden />
        {isPublic ? "Groupe public" : "Groupe privé"} · {HINTS[group.visibility].toLowerCase()}
      </p>
    )
  }

  return (
    <SettingRow
      icon={isPublic ? GlobeIcon : LockKeyIcon}
      label="Groupe public"
      hint={
        isLocked
          ? "Verrouillé : introuvable tant qu'il l'est, quel que soit ce réglage"
          : isPublic && pending > 0
            ? `${HINTS.public}. Le rendre privé effacera ${pending > 1 ? `les ${pending} demandes` : "la demande"} en attente`
            : HINTS[group.visibility]
      }
      checked={isPublic}
      disabled={isSaving || isLocked}
      onCheckedChange={(next) => void toggle(next)}
      tone={isPublic ? "voice" : "default"}
    />
  )
}
