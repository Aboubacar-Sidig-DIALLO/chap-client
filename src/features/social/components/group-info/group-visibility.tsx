"use client"

import { useState } from "react"
import { GlobeIcon, LockKeyIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import type { GroupSummary, GroupVisibility } from "../../types"
import { SettingRow } from "./group-permissions"
import type { RunAction } from "./shared"

/** En une ligne : ce que la visibilité change pour les autres. */
const HINTS: Record<GroupVisibility, string> = {
  public: "Visible dans la recherche",
  private: "Sur invitation uniquement",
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
 * demandes en attente : s'il y en a, on le confirme avant, pas après.
 */
export function GroupVisibilityRow({ group, isOwner, run, onChange }: GroupVisibilityRowProps) {
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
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
      <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
        <HugeiconsIcon icon={isPublic ? GlobeIcon : LockKeyIcon} size={14} strokeWidth={2} aria-hidden />
        {isPublic ? "Groupe public" : "Groupe privé"} · {HINTS[group.visibility].toLowerCase()}
      </p>
    )
  }

  return (
    <>
      <SettingRow
        icon={isPublic ? GlobeIcon : LockKeyIcon}
        label="Groupe public"
        hint={isLocked ? "Introuvable pendant le verrouillage" : HINTS[group.visibility]}
        checked={isPublic}
        disabled={isSaving || isLocked}
        // Des demandes attendent : les effacer en le rendant privé se confirme.
        onCheckedChange={(next) => (!next && pending > 0 ? setIsConfirmOpen(true) : void toggle(next))}
        tone={isPublic && !isLocked ? "voice" : "default"}
      />
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title="Rendre le groupe privé ?"
        description={`Il ne sera plus trouvable, et ${pending > 1 ? `les ${pending} demandes en attente seront effacées` : "la demande en attente sera effacée"}.`}
        confirmLabel="Rendre privé"
        onConfirm={() => void toggle(false)}
      />
    </>
  )
}
