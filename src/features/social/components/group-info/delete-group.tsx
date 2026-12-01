"use client"

import { useId, useState } from "react"
import {
  ArrowRight01Icon,
  BubbleChatIcon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  MailRemove01Icon,
  UserRemove01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { ReducedMotionConfig, scale, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { formatNameList } from "@/features/chat/lib/format"
import { GROUP_NAME_MAX_LENGTH } from "../../lib/config"
import { confirmsGroupName } from "../../lib/group-rights"
import type { GroupSummary } from "../../types"
import { GROUP_DANGER_BUTTON_CLASS } from "./leave-group"
import { type RunAction, toAvatarUser, ViewHeader } from "./shared"

/** Avatars montrés parmi les membres qui seront retirés. */
const MAX_AVATARS = 4

/** Ouvre l'écran de suppression : une étape à part, jamais un simple clic. */
export function DeleteGroupButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" onClick={onClick} className={GROUP_DANGER_BUTTON_CLASS}>
      <HugeiconsIcon icon={Delete02Icon} size={18} strokeWidth={2} aria-hidden />
      Supprimer le groupe
    </Button>
  )
}

interface DeleteGroupViewProps {
  group: GroupSummary
  currentUserId: string
  run: RunAction
  error: React.ReactNode
  onDelete: (confirmName: string) => Promise<void>
  onDeleted: () => void
  /** Partir sans tout supprimer : confier le groupe à un membre. */
  onLeaveInstead: () => void
  onBack: () => void
}

/**
 * Le propriétaire supprime le groupe pour tous. Pour que ce ne soit jamais
 * un accident : un écran à part, qui dit ce qui disparaît et qui est
 * concerné, propose de simplement partir, et demande de recopier le nom du
 * groupe. Le serveur revérifie le rôle et le nom.
 */
export function DeleteGroupView({
  group,
  currentUserId,
  run,
  error,
  onDelete,
  onDeleted,
  onLeaveInstead,
  onBack,
}: DeleteGroupViewProps) {
  const [typedName, setTypedName] = useState("")
  const [isDeleting, setIsDeleting] = useState(false)
  const hintId = useId()
  const others = group.members.filter((member) => member.id !== currentUserId)
  const isConfirmed = confirmsGroupName(typedName, group.name)

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isConfirmed || isDeleting) return
    setIsDeleting(true)
    if (await run(() => onDelete(typedName))) onDeleted()
    else setIsDeleting(false)
  }

  return (
    <>
      <ViewHeader title="Supprimer le groupe" description={`« ${group.name} »`} onBack={onBack} />

      <section
        aria-label="Ce que la suppression entraîne"
        className="flex flex-col gap-3 rounded-3xl bg-destructive/8 p-4 ring-1 ring-destructive/15 ring-inset"
      >
        <p className="text-sm font-semibold text-destructive">C&apos;est définitif, pour tout le monde.</p>
        <ul className="flex flex-col gap-2.5 text-sm">
          {others.length > 0 ? (
            <Consequence icon={UserRemove01Icon}>
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1">
                  {others.length > 1 ? `Les ${others.length} membres` : "Le membre"} (
                  {formatNameList(others.map((member) => member.name))}) en seront retirés et prévenus.
                </span>
                <span aria-hidden className="flex shrink-0 -space-x-2">
                  {others.slice(0, MAX_AVATARS).map((member) => (
                    <UserAvatar
                      key={member.id}
                      user={toAvatarUser(member)}
                      size="sm"
                      className="ring-2 ring-background"
                    />
                  ))}
                </span>
              </span>
            </Consequence>
          ) : (
            <Consequence icon={UserRemove01Icon}>Vous êtes seul dans ce groupe.</Consequence>
          )}
          <Consequence icon={BubbleChatIcon}>La conversation et tous ses messages seront effacés.</Consequence>
          {group.pendingInvitations.length > 0 && (
            <Consequence icon={MailRemove01Icon}>
              {group.pendingInvitations.length > 1
                ? `Les ${group.pendingInvitations.length} invitations en attente seront annulées.`
                : "L'invitation en attente sera annulée."}
            </Consequence>
          )}
        </ul>
      </section>

      {/* Souvent, on veut seulement partir : le groupe peut continuer sans vous. */}
      {others.length > 0 && (
        <button
          type="button"
          onClick={onLeaveInstead}
          className="press flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Vous voulez seulement partir ?</span>
            <span className="block text-muted-foreground">Confiez le groupe à un membre, il continuera sans vous.</span>
          </span>
          <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={2} aria-hidden className="shrink-0 text-muted-foreground" />
        </button>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="px-1 text-sm">
            Pour confirmer, saisissez <strong className="font-semibold select-all">{group.name}</strong>
          </span>
          <span className="relative">
            <Input
              value={typedName}
              onChange={(event) => setTypedName(event.target.value)}
              maxLength={GROUP_NAME_MAX_LENGTH * 2}
              placeholder={group.name}
              aria-describedby={hintId}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
              disabled={isDeleting}
              className="h-12 px-4 pr-11 text-base sm:h-11"
            />
            <ConfirmedMark show={isConfirmed} />
          </span>
          <span id={hintId} className="sr-only" aria-live="polite">
            {isConfirmed ? "Nom confirmé" : "Le bouton de suppression s'active une fois le nom saisi"}
          </span>
        </label>

        {error}

        <Button
          type="submit"
          variant="destructive"
          size="lg"
          disabled={!isConfirmed || isDeleting}
          className="h-12 shrink-0 text-base sm:h-11"
        >
          {isDeleting ? <Spinner /> : <HugeiconsIcon icon={Delete02Icon} size={18} strokeWidth={2} aria-hidden />}
          {isDeleting ? "Suppression…" : "Supprimer définitivement"}
        </Button>
      </form>
    </>
  )
}

function Consequence({ icon, children }: { icon: IconSvgElement; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <HugeiconsIcon icon={icon} size={18} strokeWidth={1.8} aria-hidden className="mt-px shrink-0 text-destructive" />
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  )
}

/** Coche au bout du champ : le nom correspond, la suppression est possible. */
function ConfirmedMark({ show }: { show: boolean }) {
  const swap = useTempoTransition(transition.swap)

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {show && (
          <motion.span
            aria-hidden
            initial={{ opacity: 0, scale: scale.icon }}
            animate={{ opacity: 1, scale: 1, transition: swap }}
            exit={{ opacity: 0, scale: scale.icon, transition: swap }}
            className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-destructive"
          >
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} strokeWidth={2} />
          </motion.span>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}
