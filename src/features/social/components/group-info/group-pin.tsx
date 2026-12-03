"use client"

import { useState } from "react"
import { PinIcon } from "@hugeicons/core-free-icons"
import type { GroupSummary } from "../../types"
import { SettingRow } from "./group-permissions"
import type { RunAction } from "./shared"

interface GroupPinRowProps {
  group: GroupSummary
  run: RunAction
  onChange: (pinned: boolean) => Promise<void>
}

/**
 * Épingler le groupe en haut de son accueil, pour soi seul : d'une bascule,
 * sans confirmation (cela se défait aussi vite). La limite atteinte (3
 * groupes), le serveur le dit, et la fiche l'affiche.
 */
export function GroupPinRow({ group, run, onChange }: GroupPinRowProps) {
  const [isSaving, setIsSaving] = useState(false)
  const isPinned = group.pinnedAt !== null

  async function save(pinned: boolean) {
    setIsSaving(true)
    await run(() => onChange(pinned))
    setIsSaving(false)
  }

  return (
    <SettingRow
      icon={PinIcon}
      label="Épingler en haut de l'accueil"
      hint={isPinned ? "Toujours à portée de main" : "Le garder parmi vos préférés"}
      checked={isPinned}
      disabled={isSaving}
      tone={isPinned ? "voice" : "default"}
      onCheckedChange={(next) => void save(next)}
    />
  )
}
