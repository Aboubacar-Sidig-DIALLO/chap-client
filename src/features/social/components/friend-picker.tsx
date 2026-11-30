import { Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import type { PublicUser } from "../types"

interface FriendPickerProps {
  friends: PublicUser[]
  selectedIds: ReadonlySet<string>
  onToggle: (userId: string) => void
  /** Plus aucune case ne peut être cochée (groupe complet). */
  isFull?: boolean
  /** Titre de la liste. */
  label?: string
  /** Proposé tant qu'il reste des amis à cocher : les cocher tous d'un geste. */
  onSelectAll?: () => void
}

/**
 * Amis à cocher, pour créer un groupe, y ajouter des membres ou leur envoyer
 * un vocal. Cases à cocher natives (clavier, lecteurs d'écran), habillées en
 * lignes tactiles.
 */
export function FriendPicker({
  friends,
  selectedIds,
  onToggle,
  isFull = false,
  label = "Membres",
  onSelectAll,
}: FriendPickerProps) {
  const canSelectAll = onSelectAll && !isFull && selectedIds.size < friends.length

  return (
    <fieldset className="flex min-h-0 flex-col gap-1.5">
      <legend className="mb-1.5 flex w-full items-center justify-between gap-2 px-1 text-sm font-medium">
        {label}
        <span className="flex items-center gap-2 font-normal text-muted-foreground tabular-nums">
          {selectedIds.size > 0 && `${selectedIds.size} sélectionné${selectedIds.size > 1 ? "s" : ""}`}
          {canSelectAll && (
            <button
              type="button"
              onClick={onSelectAll}
              className="rounded-md font-medium text-voice outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Tout cocher
            </button>
          )}
        </span>
      </legend>
      <ul className="-mx-2 min-h-0 overflow-y-auto overscroll-contain">
        {friends.map((friend) => {
          const isSelected = selectedIds.has(friend.id)
          return (
            <li key={friend.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-2 transition-colors hover:bg-muted has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 has-disabled:cursor-not-allowed has-disabled:opacity-50">
                <input
                  type="checkbox"
                  checked={isSelected}
                  disabled={!isSelected && isFull}
                  onChange={() => onToggle(friend.id)}
                  className="peer sr-only"
                />
                <UserAvatar user={{ id: friend.id, name: friend.name, avatarUrl: friend.image ?? undefined }} />
                <span className="min-w-0 flex-1 truncate">{friend.name}</span>
                <span
                  aria-hidden
                  className="flex size-6 items-center justify-center rounded-full border-2 border-border text-transparent transition-colors peer-checked:border-voice peer-checked:bg-voice peer-checked:text-voice-foreground"
                >
                  <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={3} />
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}

/** Sélection d'amis : cocher ou décocher un ami. */
export function toggleId(current: ReadonlySet<string>, userId: string): ReadonlySet<string> {
  const next = new Set(current)
  if (!next.delete(userId)) next.add(userId)
  return next
}
