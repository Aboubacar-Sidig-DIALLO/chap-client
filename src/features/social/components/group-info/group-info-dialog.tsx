"use client"

import { useState } from "react"
import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog"
import { SHEET_BACKDROP_CLASS } from "@/components/confirm-dialog"
import { type ViewDirection, ViewSwap } from "@/components/motion/view-swap"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { InvitePanel } from "@/features/invites/components/invite-panel"
import { getErrorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useGroupDetails } from "../../hooks/use-group-details"
import { canAddMembers, canStartCall, roleIn } from "../../lib/group-rights"
import { PhotoError } from "../../lib/group-photo"
import type { GroupSummary } from "../../types"
import { GroupIdentity } from "./group-identity"
import { MemberList } from "./group-members"
import { GroupCountdownCard, GroupLifetimeRow, GroupLifetimeView } from "./group-lifetime"
import { GroupScheduledCall, ScheduleCallView } from "./group-scheduled-call"
import { GroupLockedBanner, GroupLockRow } from "./group-lock"
import { GroupAbout } from "../group-about"
import { GroupDescriptionView } from "./group-description"
import { GroupMuteRow, GroupMuteView } from "./group-mute"
import { GroupPinRow } from "./group-pin"
import { GroupVisibilityRow } from "./group-visibility"
import { InviteFriends } from "./invite-friends"
import { JoinRequests } from "./join-requests"
import { PendingInvitations } from "./pending-invitations"
import { GroupPermissionsView, MemberSettingsView, PermissionsRow, SettingsCard } from "./group-permissions"
import { DeleteGroupButton, DeleteGroupView } from "./delete-group"
import { ChooseSuccessorView, LeaveGroupButton } from "./leave-group"
import { ActionError, type RunAction, ViewHeader } from "./shared"

type GroupDetails = ReturnType<typeof useGroupDetails>

/** Vue affichée dans la fiche : la fiche elle-même, ou l'un de ses écrans. */
type View =
  | { name: "info" }
  | { name: "mute" }
  | { name: "description" }
  | { name: "lifetime" }
  | { name: "call" }
  | { name: "add" }
  | { name: "invite" }
  | { name: "permissions" }
  | { name: "member"; memberId: string }
  | { name: "leave" }
  | { name: "delete" }

interface GroupInfoDialogProps {
  groupId: string
  currentUserId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Vous avez quitté ou supprimé le groupe (ex. revenir à l'accueil si sa conversation était ouverte). */
  onLeft?: () => void
}

/**
 * Fiche d'un groupe : sa photo, son nom, ses membres. Tout le monde la
 * consulte et peut quitter le groupe. Le propriétaire modifie tout (nom,
 * photo, membres, administrateurs, autorisations) et peut supprimer le
 * groupe ; ses administrateurs ajoutent des membres.
 * Feuille ancrée en bas sur mobile, fenêtre centrée sur grand écran.
 */
export function GroupInfoDialog({ groupId, currentUserId, open, onOpenChange, onLeft }: GroupInfoDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={SHEET_BACKDROP_CLASS} />
        <Dialog.Popup
          from="bottom"
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col gap-3 overflow-y-auto overscroll-contain rounded-t-3xl border-t bg-background p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl outline-none",
            "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:pb-6"
          )}
        >
          <div aria-hidden className="mx-auto -mt-2 h-1 w-10 shrink-0 rounded-full bg-muted sm:hidden" />
          {/* Monté à chaque ouverture : données fraîches, formulaire vierge. */}
          <GroupInfo
            groupId={groupId}
            currentUserId={currentUserId}
            onClose={() => onOpenChange(false)}
            onLeft={() => {
              onOpenChange(false)
              onLeft?.()
            }}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

interface GroupInfoProps {
  groupId: string
  currentUserId: string
  onClose: () => void
  onLeft: () => void
}

function GroupInfo({ groupId, currentUserId, onClose, onLeft }: GroupInfoProps) {
  const details = useGroupDetails(groupId)
  const [view, setView] = useState<View>(INFO)
  const [error, setError] = useState<string | null>(null)

  const run: RunAction = async (action) => {
    setError(null)
    try {
      await action()
      return true
    } catch (actionError) {
      setError(actionError instanceof PhotoError ? actionError.message : getErrorMessage(actionError))
      return false
    }
  }

  function go(next: View) {
    setError(null)
    setView(next)
  }
  const back = () => go(INFO)

  const { group, status } = details
  // Les droits suivent le groupe en temps réel : une vue devenue interdite
  // (rôle retiré, membre parti entre-temps) laisse place à la fiche.
  const shown = group ? allowedView(view, group, currentUserId) : null
  const viewKey = shown ? viewKeyOf(shown) : "placeholder"

  // Vers un écran, la vue arrive de la droite ; en revenant à la fiche, de la gauche.
  const [transition, setTransition] = useState({ key: viewKey, direction: 1 as ViewDirection })
  if (transition.key !== viewKey) {
    const isBack = viewKey === "info" && transition.key !== "placeholder"
    setTransition({ key: viewKey, direction: isBack ? -1 : 1 })
  }

  return (
    <ViewSwap viewKey={viewKey} direction={transition.direction} className="flex flex-col gap-5">
      {!group || !shown ? (
        <GroupInfoPlaceholder status={status} onRetry={details.reload} onClose={onClose} />
      ) : (
        <GroupInfoView
          view={shown}
          group={group}
          details={details}
          currentUserId={currentUserId}
          error={error}
          run={run}
          go={go}
          back={back}
          onLeft={onLeft}
        />
      )}
    </ViewSwap>
  )
}

const INFO: View = { name: "info" }

function viewKeyOf(view: View) {
  return view.name === "member" ? `member:${view.memberId}` : view.name
}

/** La vue demandée si `userId` y a droit dans ce groupe ; sinon la fiche. */
function allowedView(view: View, group: GroupSummary, userId: string): View {
  const role = roleIn(group, userId)
  const isOwner = role === "owner"
  switch (view.name) {
    case "add":
    case "invite":
      return canAddMembers(role) ? view : INFO
    case "permissions":
    case "lifetime":
    case "description":
      return isOwner ? view : INFO
    case "call":
      return canStartCall(group, userId) ? view : INFO
    case "member":
      return isOwner && view.memberId !== userId && group.members.some((member) => member.id === view.memberId)
        ? view
        : INFO
    case "leave":
      return isOwner && group.members.length > 1 ? view : INFO
    case "delete":
      return isOwner ? view : INFO
    case "info":
    case "mute":
      return view
  }
}

interface GroupInfoViewProps {
  view: View
  group: GroupSummary
  details: GroupDetails
  currentUserId: string
  error: string | null
  run: RunAction
  go: (view: View) => void
  back: () => void
  onLeft: () => void
}

/** Le contenu de la vue affichée (droits déjà vérifiés par `allowedView`). */
function GroupInfoView({ view, group, details, currentUserId, error, run, go, back, onLeft }: GroupInfoViewProps) {
  const role = roleIn(group, currentUserId)
  const isOwner = role === "owner"
  const errorNotice = <ActionError message={error} />

  switch (view.name) {
    case "add":
      return (
        <InviteFriends
          group={group}
          friends={details.friends}
          run={run}
          error={errorNotice}
          onInvite={details.invite}
          onBack={back}
        />
      )

    case "invite":
      return (
        <>
          <ViewHeader title="Inviter par lien" description="Même sans être amis · valable 1 minute" onBack={back} />
          <InvitePanel
            target={{ type: "group", groupId: group.id }}
            shareText={`Rejoins le groupe « ${group.name} », le lien est valable 1 minute :`}
          />
        </>
      )

    case "permissions":
      return (
        <GroupPermissionsView group={group} run={run} error={errorNotice} onSave={details.setPermissions} onBack={back} />
      )

    case "mute":
      return <GroupMuteView group={group} run={run} error={errorNotice} onChange={details.setMute} onBack={back} />

    case "description":
      return (
        <GroupDescriptionView group={group} run={run} error={errorNotice} onChange={details.setDescription} onBack={back} />
      )

    case "lifetime":
      return (
        <GroupLifetimeView group={group} run={run} error={errorNotice} onChange={details.setLifetime} onBack={back} />
      )

    case "call":
      return (
        <ScheduleCallView group={group} run={run} error={errorNotice} onSchedule={details.scheduleCall} onBack={back} />
      )

    case "member": {
      const member = group.members.find((item) => item.id === view.memberId)
      if (!member) return null
      return (
        <MemberSettingsView
          group={group}
          member={member}
          run={run}
          error={errorNotice}
          onRoleChange={(nextRole) => details.setMemberRole(member.id, nextRole)}
          onPermissionsChange={(permissions) => details.setMemberPermissions(member.id, permissions)}
          onRemove={() => details.removeMember(member.id)}
          onBack={back}
        />
      )
    }

    case "leave":
      return (
        <ChooseSuccessorView
          group={group}
          currentUserId={currentUserId}
          run={run}
          error={errorNotice}
          onLeave={details.leave}
          onLeft={onLeft}
          onBack={back}
        />
      )

    case "delete":
      return (
        <DeleteGroupView
          group={group}
          currentUserId={currentUserId}
          run={run}
          error={errorNotice}
          onDelete={details.remove}
          onDeleted={onLeft}
          onLeaveInstead={() => go({ name: "leave" })}
          onBack={back}
        />
      )

    case "info":
      return (
        <>
          <GroupIdentity
            group={group}
            isOwner={isOwner}
            run={run}
            onRename={details.rename}
            onPhotoChange={details.setPhoto}
            onPhotoRemove={details.removePhoto}
          />
          <GroupAbout
            name={group.name}
            description={group.description}
            voiceDescription={group.voiceDescription}
            onEdit={isOwner ? () => go({ name: "description" }) : undefined}
          />
          {errorNotice}
          {/* Verrouillé : c'est la première chose à savoir. */}
          <GroupLockedBanner group={group} isOwner={isOwner} />
          {/* Éphémère : le temps qui lui reste, avant tout le reste de sa vie de groupe. */}
          {group.expiresAt && (
            <GroupCountdownCard
              expiresAt={group.expiresAt}
              onEdit={isOwner ? () => go({ name: "lifetime" }) : undefined}
            />
          )}
          {/* L'appel prévu, et son compte à rebours ; ou de quoi en prévoir un. */}
          <GroupScheduledCall
            group={group}
            currentUserId={currentUserId}
            onCancel={details.cancelScheduledCall}
            onSchedule={() => go({ name: "call" })}
          />
          {/* Une réponse est attendue : les demandes passent avant tout le reste. */}
          <JoinRequests
            requests={group.joinRequests}
            isLocked={group.lockedAt !== null}
            run={run}
            onAccept={details.acceptJoinRequest}
            onDecline={details.declineJoinRequest}
          />
          {/* Pour vous seul : faire taire un groupe bavard, ou garder un préféré en haut de l'accueil. */}
          <SettingsCard label="Pour vous">
            <GroupMuteRow group={group} onClick={() => go({ name: "mute" })} />
            <GroupPinRow group={group} run={run} onChange={details.setPinned} />
          </SettingsCard>
          {/* Les réglages du groupe, réunis : qui le trouve, s'il vit, qui peut quoi. */}
          {isOwner ? (
            <section aria-labelledby="group-settings" className="flex flex-col gap-1.5">
              <h3 id="group-settings" className="px-1 text-sm font-medium">
                Réglages
              </h3>
              <SettingsCard label="Réglages du groupe">
                <GroupVisibilityRow group={group} isOwner run={run} onChange={details.setVisibility} />
                <GroupLifetimeRow group={group} onClick={() => go({ name: "lifetime" })} />
                <GroupLockRow group={group} run={run} onChange={details.setLocked} />
                <PermissionsRow group={group} onClick={() => go({ name: "permissions" })} />
              </SettingsCard>
            </section>
          ) : (
            <GroupVisibilityRow group={group} isOwner={false} run={run} onChange={details.setVisibility} />
          )}
          <MemberList
            group={group}
            currentUserId={currentUserId}
            isOwner={isOwner}
            canAdd={canAddMembers(role)}
            onAddClick={() => go({ name: "add" })}
            onInviteClick={() => go({ name: "invite" })}
            onMemberClick={(clicked) => go({ name: "member", memberId: clicked.id })}
          />
          <PendingInvitations
            invitations={group.pendingInvitations}
            canCancel={canAddMembers(role)}
            run={run}
            onCancel={details.cancelInvitation}
          />
          {/* À part, en bas : partir, et pour le propriétaire seul, supprimer. */}
          <div className="-mx-1 flex flex-col gap-1 border-t pt-3">
            <LeaveGroupButton
              group={group}
              currentUserId={currentUserId}
              run={run}
              onLeave={() => details.leave()}
              onLeft={onLeft}
              onChooseSuccessor={() => go({ name: "leave" })}
            />
            {isOwner && <DeleteGroupButton onClick={() => go({ name: "delete" })} />}
          </div>
        </>
      )
  }
}

/** Chargement, groupe disparu ou erreur : de quoi patienter, comprendre ou réessayer. */
function GroupInfoPlaceholder({
  status,
  onRetry,
  onClose,
}: {
  status: GroupDetails["status"]
  onRetry: () => Promise<void>
  onClose: () => void
}) {
  if (status === "loading" || status === "ready") {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-10 text-sm text-muted-foreground">
        <Dialog.Title className="sr-only">Infos du groupe</Dialog.Title>
        <Spinner size={20} /> Chargement du groupe…
      </div>
    )
  }

  const isMissing = status === "missing"
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <div className="space-y-1">
        <Dialog.Title className="font-semibold">
          {isMissing ? "Groupe introuvable" : "Impossible d'afficher le groupe"}
        </Dialog.Title>
        <Dialog.Description className="text-sm text-muted-foreground">
          {isMissing
            ? "Ce groupe n'existe plus, ou vous n'en faites plus partie."
            : "Vérifiez votre connexion, puis réessayez."}
        </Dialog.Description>
      </div>
      <Button variant="outline" onClick={isMissing ? onClose : () => void onRetry()}>
        {isMissing ? "Fermer" : "Réessayer"}
      </Button>
    </div>
  )
}
