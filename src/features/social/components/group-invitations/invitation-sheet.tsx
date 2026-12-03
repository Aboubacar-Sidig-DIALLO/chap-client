"use client"

import { useRouter } from "next/navigation"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { SHEET_BACKDROP_CLASS } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { ROUTES } from "@/features/auth/lib/routes"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { cn } from "@/lib/utils"
import { type InvitationResponders, useInvitationResponse } from "../../hooks/use-invitation-response"
import { useNow } from "../../hooks/use-now"
import { formatInvitedAgo, formatMemberCount } from "../../lib/invitations"
import type { GroupInvitation } from "../../types"
import { GroupAbout } from "../group-about"
import { GroupAvatar } from "../group-avatar"
import { toAvatarUser } from "../group-info/shared"
import { InvitationMembers } from "./invitation-members"

interface InvitationSheetProps extends InvitationResponders {
  /** Gardée à la fermeture, pour que la feuille s'efface en douceur. */
  invitation: GroupInvitation | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Une invitation à rejoindre un groupe, en détail : le groupe, qui invite,
 * ceux qu'on y retrouverait. On rejoint (la conversation du groupe s'ouvre)
 * ou on refuse, sans que personne n'en soit averti.
 * Feuille ancrée en bas sur mobile, fenêtre centrée sur grand écran.
 */
export function InvitationSheet({ invitation, open, onOpenChange, ...responders }: InvitationSheetProps) {
  return (
    <Dialog.Root open={open && invitation !== null} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={SHEET_BACKDROP_CLASS} />
        <Dialog.Popup
          from="bottom"
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col gap-5 overflow-y-auto overscroll-contain rounded-t-3xl border-t bg-background p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl outline-none",
            "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:pb-6"
          )}
        >
          <div aria-hidden className="mx-auto -mt-2 h-1 w-10 shrink-0 rounded-full bg-muted sm:hidden" />
          {invitation && (
            <InvitationDetails
              key={invitation.id}
              invitation={invitation}
              onClose={() => onOpenChange(false)}
              {...responders}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

interface InvitationDetailsProps extends InvitationResponders {
  invitation: GroupInvitation
  onClose: () => void
}

function InvitationDetails({ invitation, onClose, ...responders }: InvitationDetailsProps) {
  const router = useRouter()
  const now = useNow()
  const { pending, accept, decline } = useInvitationResponse(invitation.id, responders)
  const { group, invitedBy } = invitation

  async function handleAccept() {
    const joined = await accept()
    if (!joined) return
    onClose()
    router.push(ROUTES.group(joined.id))
  }

  async function handleDecline() {
    await decline()
    onClose()
  }

  return (
    <>
      <header className="flex flex-col items-center gap-3 text-center">
        <GroupAvatar group={group} size="xl" />
        <div className="min-w-0 space-y-1">
          <Dialog.Title className="truncate text-xl font-semibold">{group.name}</Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground">
            Invitation à rejoindre le groupe · {formatMemberCount(group.members.length)}
          </Dialog.Description>
        </div>
      </header>

      {/* Ce qu'est le groupe, de la voix ou des mots de qui l'a créé : de quoi choisir en connaissance de cause. */}
      <GroupAbout name={group.name} description={group.description} voiceDescription={group.voiceDescription} />

      <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-3">
        <UserAvatar user={toAvatarUser(invitedBy)} size="lg" />
        <p className="min-w-0 flex-1 text-sm">
          <strong className="font-semibold">{invitedBy.name}</strong> vous invite à rejoindre ce groupe
          <span className="block text-xs text-muted-foreground">{formatInvitedAgo(invitation.createdAt, now)}</span>
        </p>
      </div>

      <InvitationMembers members={group.members} />

      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        En rejoignant, les membres verront votre nom et votre photo, et vous pourrez échanger avec eux. Vous pourrez
        quitter le groupe à tout moment. Refuser ne prévient personne.
      </p>

      <div className="grid shrink-0 grid-cols-2 gap-2">
        <Button variant="outline" size="lg" onClick={() => void handleDecline()} disabled={pending !== null} className="h-12 sm:h-11">
          {pending === "decline" && <Spinner />}
          Refuser
        </Button>
        <Button size="lg" onClick={() => void handleAccept()} disabled={pending !== null} className="h-12 sm:h-11">
          {pending === "accept" && <Spinner />}
          Rejoindre
        </Button>
      </div>
    </>
  )
}
