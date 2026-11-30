"use client"

import { useState } from "react"
import { MailAdd01Icon } from "@hugeicons/core-free-icons"
import { Reveal } from "@/components/motion/reveal"
import type { InvitationResponders } from "../../hooks/use-invitation-response"
import { firstNameOf, formatMemberCount } from "../../lib/invitations"
import type { GroupInvitation } from "../../types"
import { GroupAvatar } from "../group-avatar"
import { ListRow } from "../list-row"
import { Section, SectionList } from "../section"
import { InvitationActions } from "./invitation-actions"
import { InvitationSheet } from "./invitation-sheet"

interface GroupInvitationsSectionProps extends InvitationResponders {
  invitations: GroupInvitation[]
  /**
   * Groupe dont l'invitation est affichée en détail (une seule invitation par
   * groupe), `null` sinon. Pilotée d'en haut : l'annonce peut l'ouvrir.
   */
  openGroupId: string | null
  onOpenGroupIdChange: (groupId: string | null) => void
}

/**
 * Invitations à rejoindre un groupe : en tête de l'accueil (elles attendent
 * une réponse), elles se déplient à l'arrivée et se replient une fois
 * traitées. Une ligne s'ouvre sur le détail du groupe ; on peut aussi
 * répondre directement.
 */
export function GroupInvitationsSection({
  invitations,
  openGroupId,
  onOpenGroupIdChange,
  ...responders
}: GroupInvitationsSectionProps) {
  // Une invitation traitée ailleurs (autre onglet, devenue caduque) ferme sa fiche.
  const opened = invitations.find((invitation) => invitation.group.id === openGroupId) ?? null
  const [lastOpened, setLastOpened] = useState<GroupInvitation | null>(opened)
  if (opened && opened !== lastOpened) setLastOpened(opened)

  return (
    <>
      <Reveal show={invitations.length > 0} gap="var(--home-gap)" gapSide="after">
        <Section title="Invitations de groupe" icon={MailAdd01Icon} count={invitations.length}>
          <SectionList>
            {invitations.map((invitation) => (
              <ListRow
                key={invitation.id}
                title={invitation.group.name}
                leading={<GroupAvatar group={invitation.group} />}
                description={`${firstNameOf(invitation.invitedBy.name)} vous invite · ${formatMemberCount(invitation.group.members.length)}`}
                onClick={() => onOpenGroupIdChange(invitation.group.id)}
                actions={
                  <InvitationActions
                    invitationId={invitation.id}
                    groupName={invitation.group.name}
                    {...responders}
                  />
                }
              />
            ))}
          </SectionList>
        </Section>
      </Reveal>
      <InvitationSheet
        invitation={lastOpened}
        open={opened !== null}
        onOpenChange={(open) => {
          if (!open) onOpenGroupIdChange(null)
        }}
        {...responders}
      />
    </>
  )
}
