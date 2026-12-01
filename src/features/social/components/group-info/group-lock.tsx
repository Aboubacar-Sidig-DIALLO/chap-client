"use client"

import { useState } from "react"
import { LockIcon, SquareUnlock02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import {
  blur,
  ReducedMotionConfig,
  transition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { ConfirmDialog } from "@/components/confirm-dialog"
import type { GroupSummary } from "../../types"
import { SettingRow } from "./group-permissions"
import type { RunAction } from "./shared"

interface GroupLockRowProps {
  group: GroupSummary
  run: RunAction
  onChange: (locked: boolean) => Promise<void>
}

/**
 * Propriétaire : verrouiller le groupe, un réglage parmi les autres. Le
 * verrouiller se confirme (tout s'arrête pour tous) ; le rouvrir, non : cela
 * ne fait que rétablir.
 */
export function GroupLockRow({ group, run, onChange }: GroupLockRowProps) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const isLocked = group.lockedAt !== null

  async function save(locked: boolean) {
    setIsSaving(true)
    await run(() => onChange(locked))
    setIsSaving(false)
  }

  return (
    <>
      <SettingRow
        icon={isLocked ? LockIcon : SquareUnlock02Icon}
        label="Verrouiller le groupe"
        hint={isLocked ? "En pause : rien n'y passe" : "Tout mettre en pause, pour tous"}
        checked={isLocked}
        disabled={isSaving}
        tone={isLocked ? "warning" : "default"}
        onCheckedChange={(next) => (next ? setIsConfirmOpen(true) : void save(false))}
      />
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title={`Verrouiller « ${group.name} » ?`}
        description="Plus personne ne pourra y écrire, envoyer de vocal ni appeler, vous compris, et un appel en cours s'arrêtera. Le groupe devient introuvable et personne ne peut le rejoindre. Déverrouillez-le à tout moment pour tout retrouver."
        confirmLabel="Verrouiller"
        onConfirm={() => void save(true)}
      />
    </>
  )
}

/**
 * En tête de fiche, tant que le groupe est verrouillé : pourquoi rien ne
 * passe. Il se déplie et se replie en douceur au (dé)verrouillage.
 */
export function GroupLockedBanner({ group, isOwner }: { group: GroupSummary; isOwner: boolean }) {
  const unfold = useTempoTransition(transition.disclosure)
  const isLocked = group.lockedAt !== null

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {isLocked && (
          <motion.div
            key="locked"
            role="status"
            initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
            animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
            exit={{ height: 0, opacity: 0, filter: blur.disclosure }}
            transition={unfold}
            className="overflow-hidden"
          >
            <div className="flex items-start gap-3 rounded-2xl bg-amber-500/10 px-3.5 py-3 text-sm">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-500/14 text-amber-700 dark:text-amber-300">
                <HugeiconsIcon icon={LockIcon} size={18} strokeWidth={2} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Groupe verrouillé</span>
                <span className="block text-muted-foreground">
                  {isOwner
                    ? "Rien n'y passe et il est introuvable, jusqu'à ce que vous le déverrouilliez."
                    : "Son propriétaire l'a verrouillé pour le moment : rien n'y passe."}
                </span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}
