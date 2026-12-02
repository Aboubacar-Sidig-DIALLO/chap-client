"use client"

import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { Reveal } from "@/components/motion/reveal"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import type { SessionUser } from "@/features/auth/components/session-gate"
import { PAGE_ENTRANCE } from "@/lib/motion"
import type { useSocial } from "../hooks/use-social"
import type { useUserSearch } from "../hooks/use-user-search"
import type { DialogState } from "./create-group-dialog"
import { FriendsSection } from "./friends-section"
import { GroupInvitationsSection } from "./group-invitations/group-invitations-section"
import { GroupsSection } from "./groups-section"
import { LoadError, SectionsSkeleton } from "./load-states"
import { SearchResults } from "./search-results"

interface HomeContentProps {
  user: SessionUser
  activeKey: string | null
  searchInput: string
  search: ReturnType<typeof useUserSearch>
  social: ReturnType<typeof useSocial>
  onAdd: (userId: string) => Promise<unknown>
  onRemove: (userId: string) => Promise<unknown>
  onRequestToJoin: (groupId: string) => Promise<unknown>
  onCancelJoinRequest: (groupId: string) => Promise<unknown>
  /** Bloque un ami (`true`) ou le débloque (`false`). */
  onSetBlocked: (userId: string, blocked: boolean) => Promise<unknown>
  onFindFriends: () => void
  /** Fenêtre « Nouveau groupe », ouvrable aussi depuis le panneau de bienvenue. */
  createGroupDialog: DialogState
  /** Invitation de groupe affichée en détail, ouvrable aussi depuis l'annonce. */
  openInvitation: { groupId: string | null; onChange: (groupId: string | null) => void }
}

/**
 * Sous la recherche : ses résultats dès qu'on tape un nom, sinon amis et
 * groupes. Passer de l'un à l'autre (ou du chargement aux listes) se fait en
 * fondu, sur place.
 */
export function HomeContent(props: HomeContentProps) {
  const { search, social } = props
  const view = search.isActive
    ? "search"
    : search.needsMoreCharacters
      ? "hint"
      : social.overview && social.groups
        ? "sections"
        : social.error
          ? "error"
          : "loading"

  return (
    <Swap swapKey={view}>
      <HomeContentView {...props} />
    </Swap>
  )
}

function HomeContentView({
  user,
  activeKey,
  searchInput,
  search,
  social,
  onAdd,
  onRemove,
  onRequestToJoin,
  onCancelJoinRequest,
  onSetBlocked,
  onFindFriends,
  createGroupDialog,
  openInvitation,
}: HomeContentProps) {
  if (search.isActive) {
    return (
      <SearchResults
        query={searchInput}
        results={search.results}
        groups={search.groups}
        onRequestToJoin={onRequestToJoin}
        onCancelJoinRequest={onCancelJoinRequest}
        isSearching={search.isSearching}
        error={search.error}
        onAdd={onAdd}
        onRemove={onRemove}
      />
    )
  }

  if (search.needsMoreCharacters) {
    return <p className="px-1 text-sm text-muted-foreground">Encore une lettre…</p>
  }

  if (!social.overview || !social.groups) {
    if (social.error) return <LoadError message={social.error} onRetry={social.reload} />
    return <SectionsSkeleton />
  }

  return (
    // `--home-gap` : l'espace entre les sections, repris par celles qui se déplient.
    <Effect {...PAGE_ENTRANCE} className="flex flex-col gap-(--home-gap) [--home-gap:1.5rem] md:[--home-gap:1.25rem]">
      {/* Échec d'une action, les listes restent affichées. */}
      <Reveal show={Boolean(social.error)} gap="var(--home-gap)" gapSide="after">
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl bg-destructive/10 py-2 pr-2 pl-4 text-sm text-destructive"
        >
          <span>{social.error}</span>
          <Button variant="ghost" size="sm" onClick={social.dismissError} className="shrink-0">
            OK
          </Button>
        </div>
      </Reveal>
      <GroupInvitationsSection
        invitations={social.invitations}
        openGroupId={openInvitation.groupId}
        onOpenGroupIdChange={openInvitation.onChange}
        onAccept={social.acceptInvitation}
        onDecline={social.declineInvitation}
      />
      <FriendsSection
        currentUserId={user.id}
        overview={social.overview}
        onAdd={onAdd}
        onRemove={onRemove}
        onSetBlocked={onSetBlocked}
        onFindFriends={onFindFriends}
        unreadCount={social.unreadCount}
        activeKey={activeKey}
      />
      <GroupsSection
        currentUserId={user.id}
        groups={social.groups}
        friends={social.overview.friends}
        onCreate={social.createGroup}
        unreadCount={social.unreadCount}
        hasUnreadMention={social.hasUnreadMention}
        activeKey={activeKey}
        createGroupDialog={createGroupDialog}
      />
    </Effect>
  )
}
