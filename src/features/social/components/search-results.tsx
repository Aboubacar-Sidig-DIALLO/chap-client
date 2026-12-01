"use client"

import { Search01Icon, UserGroupIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import type { GroupSearchResult, Relation, SearchResult } from "../types"
import { GroupResultRow } from "./group-result-row"
import { InviteButton } from "./invite-button"
import { PersonRow } from "./person-row"
import { RelationActions } from "./relation-actions"
import { Section, SectionEmpty, SectionList } from "./section"

const RELATION_LABEL: Partial<Record<Relation, string>> = {
  incoming: "Vous a envoyé une demande",
  outgoing: "Demande envoyée",
}

interface SearchResultsProps {
  query: string
  results: SearchResult[]
  /** Groupes publics du même nom. */
  groups: GroupSearchResult[]
  isSearching: boolean
  error: string | null
  onAdd: (userId: string) => Promise<unknown>
  onRemove: (userId: string) => Promise<unknown>
  onRequestToJoin: (groupId: string) => Promise<unknown>
  onCancelJoinRequest: (groupId: string) => Promise<unknown>
}

/**
 * Résultats de recherche : des personnes, chacune avec l'action adaptée au
 * lien que l'on a avec elle, puis les groupes publics, à rejoindre.
 */
export function SearchResults({
  query,
  results,
  groups,
  isSearching,
  error,
  onAdd,
  onRemove,
  onRequestToJoin,
  onCancelJoinRequest,
}: SearchResultsProps) {
  if (error) {
    return <p role="alert" className="px-1 text-sm text-destructive">{error}</p>
  }

  if (results.length === 0 && groups.length === 0) {
    if (isSearching) return null
    return (
      <SectionEmpty
        icon={<HugeiconsIcon icon={Search01Icon} strokeWidth={2} />}
        title="Aucun résultat"
        description={`Ni personne ni groupe public ne s'appelle « ${query.trim()} » ici pour l'instant. Vérifiez l'orthographe, ou invitez cette personne à vous rejoindre.`}
        action={<InviteButton />}
      />
    )
  }

  return (
    // Résultats précédents atténués pendant la recherche suivante.
    <div aria-busy={isSearching} className={cn("flex flex-col gap-5 transition-opacity", isSearching && "opacity-60")}>
      {results.length > 0 && (
        <Section title="Personnes" icon={Search01Icon} count={results.length}>
          <SectionList>
            {results.map((user) => (
              <PersonRow
                key={user.id}
                user={user}
                description={RELATION_LABEL[user.relation]}
                actions={
                  <RelationActions
                    name={user.name}
                    relation={user.relation}
                    onAdd={() => onAdd(user.id)}
                    onRemove={() => onRemove(user.id)}
                  />
                }
              />
            ))}
          </SectionList>
        </Section>
      )}
      {groups.length > 0 && (
        <Section title="Groupes publics" icon={UserGroupIcon} count={groups.length}>
          <SectionList>
            {groups.map((group) => (
              <GroupResultRow
                key={group.id}
                group={group}
                onRequest={() => onRequestToJoin(group.id)}
                onCancel={() => onCancelJoinRequest(group.id)}
              />
            ))}
          </SectionList>
        </Section>
      )}
    </div>
  )
}
