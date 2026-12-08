"use client"

import { ArrowRight01Icon, LockIcon, QrCodeIcon, UserAdd01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatedItem, AnimatedItems } from "@/components/motion/animated-list"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { GROUP_MAX_MEMBERS } from "../../lib/config"
import { GROUP_ACTIONS } from "../../lib/group-rights"
import type { GroupMember, GroupSummary } from "../../types"
import { RoleBadge, toAvatarUser } from "./shared"

const ROW_CLASS = "flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 text-left"
const ACTIONABLE_ROW_CLASS =
  "transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"

interface MemberListProps {
  group: GroupSummary
  currentUserId: string
  /** Propriétaire : chaque membre s'ouvre sur ses réglages (rôle, autorisations, retrait). */
  isOwner: boolean
  /** Propriétaire ou administrateur. */
  canAdd: boolean
  onAddClick: () => void
  /** Inviter par un lien ou un QR code éphémère (mêmes droits qu'inviter des amis). */
  onInviteClick: () => void
  onMemberClick: (member: GroupMember) => void
}

/** Membres par ordre d'arrivée, chacun avec son rôle. */
export function MemberList({
  group,
  currentUserId,
  isOwner,
  canAdd,
  onAddClick,
  onInviteClick,
  onMemberClick,
}: MemberListProps) {
  // Les invitations en attente réservent leur place.
  const isFull = group.members.length + group.pendingInvitations.length >= GROUP_MAX_MEMBERS
  // Verrouillé : personne n'y entre (le serveur le refuse) ; on le dit plutôt que d'échouer.
  const isLocked = group.lockedAt !== null

  return (
    <section aria-labelledby="group-members" className="flex flex-col gap-1.5">
      <h3 id="group-members" className="px-1 text-sm font-medium">
        Membres
      </h3>
      <ul className="-mx-2">
        {canAdd && (
          <li>
            <button
              type="button"
              onClick={onAddClick}
              disabled={isFull || isLocked}
              className={`${ROW_CLASS} ${ACTIONABLE_ROW_CLASS} text-voice`}
            >
              <span className="grid size-8 place-items-center rounded-full bg-voice/12">
                <HugeiconsIcon icon={UserAdd01Icon} size={16} strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {isFull ? "Groupe complet" : isLocked ? "Ajouts en pause" : "Ajouter des membres"}
                </span>
                {isLocked && !isFull && (
                  <span className="block text-xs text-muted-foreground">
                    Groupe verrouillé : personne n’y entre pour le moment
                  </span>
                )}
              </span>
            </button>
          </li>
        )}
        {canAdd && !isFull && !isLocked && (
          <li>
            <button type="button" onClick={onInviteClick} className={`${ROW_CLASS} ${ACTIONABLE_ROW_CLASS} text-voice`}>
              <span className="grid size-8 place-items-center rounded-full bg-voice/12">
                <HugeiconsIcon icon={QrCodeIcon} size={16} strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Inviter par lien ou QR code</span>
                <span className="block text-xs text-muted-foreground">Même sans être amis · valable 1 min</span>
              </span>
            </button>
          </li>
        )}
        <AnimatedItems>
        {group.members.map((member) => {
          const isSelf = member.id === currentUserId
          const content = <MemberSummary member={member} isSelf={isSelf} showRestrictions={isOwner} />
          // Le propriétaire règle chacun des autres membres ; lui-même a toujours tous les droits.
          return (
            <AnimatedItem key={member.id}>
              {isOwner && !isSelf ? (
                <button
                  type="button"
                  onClick={() => onMemberClick(member)}
                  aria-label={`Gérer ${member.name}`}
                  className={`${ROW_CLASS} ${ACTIONABLE_ROW_CLASS}`}
                >
                  {content}
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={16}
                    strokeWidth={2}
                    aria-hidden
                    className="shrink-0 text-muted-foreground"
                  />
                </button>
              ) : (
                <div className={ROW_CLASS}>{content}</div>
              )}
            </AnimatedItem>
          )
        })}
        </AnimatedItems>
      </ul>
    </section>
  )
}

interface MemberSummaryProps {
  member: GroupMember
  isSelf: boolean
  /** Signale les restrictions personnelles (vues par le propriétaire seul). */
  showRestrictions: boolean
}

function MemberSummary({ member, isSelf, showRestrictions }: MemberSummaryProps) {
  const restricted = GROUP_ACTIONS.filter(({ action }) => !member.permissions[action])
  const isRestricted = showRestrictions && member.role === "member" && restricted.length > 0

  return (
    <>
      <UserAvatar user={toAvatarUser(member)} />
      <span className="min-w-0 flex-1 truncate">
        {member.name}
        {isSelf && <span className="text-muted-foreground"> (vous)</span>}
      </span>
      <RoleBadge role={member.role} />
      {isRestricted && (
        <span
          title={`Restreint : ${restricted.map(({ label }) => label.toLowerCase()).join(", ")}`}
          className="flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
        >
          <HugeiconsIcon icon={LockIcon} size={12} strokeWidth={2} aria-hidden />
          Restreint
        </span>
      )}
    </>
  )
}
