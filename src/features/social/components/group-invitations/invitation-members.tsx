import { UserAvatar } from "@/features/chat/components/user-avatar"
import { formatMemberCount } from "../../lib/invitations"
import type { InvitationGroupMember } from "../../types"
import { RoleBadge, toAvatarUser } from "../group-info/shared"

interface InvitationMembersProps {
  members: InvitationGroupMember[]
}

/** Ceux qu'on retrouverait en rejoignant le groupe, par ordre d'arrivée. */
export function InvitationMembers({ members }: InvitationMembersProps) {
  return (
    <section aria-labelledby="invitation-members" className="flex min-h-0 flex-col gap-1.5">
      <h3 id="invitation-members" className="px-1 text-sm font-medium">
        {formatMemberCount(members.length)}
      </h3>
      <ul className="scrollbar-subtle -mx-2 max-h-56 overflow-y-auto overscroll-contain">
        {members.map((member) => (
          <li key={member.id} className="flex min-h-12 items-center gap-3 rounded-2xl px-2">
            <UserAvatar user={toAvatarUser(member)} />
            <span className="min-w-0 flex-1 truncate text-sm">{member.name}</span>
            <RoleBadge role={member.role} />
          </li>
        ))}
      </ul>
    </section>
  )
}
