"use client"

import { UserAdd01Icon, UserMultipleIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AutoHeight } from "@/components/motion/auto-height"
import { Reveal } from "@/components/motion/reveal"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { BroadcastDialog } from "@/features/broadcast/components/broadcast-dialog"
import { useNow } from "../hooks/use-now"
import { byPresenceThenName } from "../lib/presence"
import { conversationKey, type FriendsOverview } from "../types"
import { FriendRow } from "./friend-row"
import { InviteButton } from "./invite-button"
import { AllPinnedNote, type PinOf } from "./pinned-section"
import { PersonRow } from "./person-row"
import { RelationActions } from "./relation-actions"
import { Section, SectionEmpty, SectionList } from "./section"

interface FriendsSectionProps {
  currentUserId: string
  overview: FriendsOverview
  onRemove: (userId: string) => Promise<unknown>
  onAdd: (userId: string) => Promise<unknown>
  /** Bloque un ami (`true`) ou le débloque (`false`). */
  onSetBlocked: (userId: string, blocked: boolean) => Promise<unknown>
  /** Place le curseur dans la recherche, pour trouver ses premiers amis. */
  onFindFriends: () => void
  /** Messages non lus reçus d'une conversation (voir `conversationKey`). */
  unreadCount: (key: string) => number
  /** Conversation ouverte à l'écran (voir `conversationKey`). */
  activeKey: string | null
  /** L'épingle d'une conversation, à proposer dans son menu. */
  pinOf: PinOf
}

/**
 * Demandes reçues en tête (elles attendent une réponse), puis les amis — hors
 * ceux épinglés en haut de l'accueil — et les demandes envoyées.
 */
export function FriendsSection({
  currentUserId,
  overview,
  onAdd,
  onRemove,
  onSetBlocked,
  onFindFriends,
  unreadCount,
  activeKey,
  pinOf,
}: FriendsSectionProps) {
  const { incoming, outgoing } = overview
  // Amis en ligne en tête ; « depuis 5 min » se met à jour tout seul.
  const friends = [...overview.friends].sort(byPresenceThenName)
  const now = useNow()
  // Une annonce ne passe pas là où la communication est bloquée.
  const reachable = friends.filter((friend) => !friend.blocking)
  // Les épinglés sont déjà en haut de l'accueil : ils n'apparaissent pas deux fois.
  const unpinned = friends.filter((friend) => !friend.pinnedAt)
  const view =
    unpinned.length === 0 && outgoing.length === 0 ? (friends.length === 0 ? "empty" : "all-pinned") : "list"

  return (
    <>
      {/* Les demandes reçues se déplient en tête, puis se replient une fois traitées. */}
      <Reveal show={incoming.length > 0} gap="var(--home-gap)" gapSide="after">
        <Section title="Demandes reçues" icon={UserAdd01Icon} count={incoming.length}>
          <SectionList>
            {incoming.map((user) => (
              <PersonRow
                key={user.id}
                user={user}
                description="Veut devenir votre ami"
                actions={
                  <RelationActions
                    name={user.name}
                    relation="incoming"
                    onAdd={() => onAdd(user.id)}
                    onRemove={() => onRemove(user.id)}
                  />
                }
              />
            ))}
          </SectionList>
        </Section>
      </Reveal>

      <Section
        title="Amis"
        icon={UserMultipleIcon}
        count={friends.length}
        action={
          <div className="flex items-center">
            {/* Une même annonce à plusieurs amis : utile dès qu'on en a deux (masquée en mode simplifié). */}
            {reachable.length >= 2 && (
              <span className="contents simple:hidden">
                <BroadcastDialog friends={reachable} />
              </span>
            )}
            <InviteButton variant="ghost" size="sm" label="Inviter" className="h-9 text-voice md:h-8" />
          </div>
        }
      >
        {/* Premier ami, dernier ami parti : la liste et l'invitation se fondent l'une dans l'autre. */}
        <AutoHeight>
        <Swap swapKey={view}>
        {view === "all-pinned" ? (
          <AllPinnedNote>Vos amis sont tous épinglés, en haut</AllPinnedNote>
        ) : view === "empty" ? (
          <SectionEmpty
            icon={<HugeiconsIcon icon={UserAdd01Icon} strokeWidth={2} />}
            title="Pas encore d'amis"
            description="Recherchez vos proches par leur nom, ou invitez-les par QR code ou lien : même sans compte, ils vous rejoignent en un instant."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={onFindFriends}>Trouver des amis</Button>
                <InviteButton />
              </div>
            }
          />
        ) : (
          <SectionList>
            {unpinned.map((friend) => {
              const key = conversationKey({ type: "direct", userId: friend.id })
              return (
                <FriendRow
                  key={friend.id}
                  friend={friend}
                  currentUserId={currentUserId}
                  now={now}
                  isActive={key === activeKey}
                  unreadCount={unreadCount(key)}
                  onRemove={onRemove}
                  onSetBlocked={onSetBlocked}
                  pin={pinOf({ type: "direct", userId: friend.id }, friend.pinnedAt)}
                />
              )
            })}
            {outgoing.map((user) => (
              <PersonRow
                key={user.id}
                user={user}
                description="Demande envoyée"
                actions={
                  <RelationActions
                    name={user.name}
                    relation="outgoing"
                    onAdd={() => onAdd(user.id)}
                    onRemove={() => onRemove(user.id)}
                  />
                }
              />
            ))}
          </SectionList>
        )}
        </Swap>
        </AutoHeight>
      </Section>
    </>
  )
}
