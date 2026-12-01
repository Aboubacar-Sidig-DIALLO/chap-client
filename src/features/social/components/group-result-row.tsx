"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight01Icon, UserAdd01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { ROUTES } from "@/features/auth/lib/routes"
import { formatMemberCount } from "../lib/invitations"
import type { GroupSearchResult, JoinStatus } from "../types"
import { GroupAvatar } from "./group-avatar"
import { ListRow } from "./list-row"

const STATUS_LABEL: Record<JoinStatus, string | null> = {
  member: "Vous en faites partie",
  requested: "Demande envoyée",
  invited: "Vous y êtes invité",
  none: null,
}

interface GroupResultRowProps {
  group: GroupSearchResult
  onRequest: () => Promise<unknown>
  onCancel: () => Promise<unknown>
}

/**
 * Un groupe public trouvé par la recherche, et le geste qui va avec : le
 * rejoindre (demande, ou entrée directe si l'on y était invité), retirer sa
 * demande, ou l'ouvrir si l'on en fait déjà partie.
 */
export function GroupResultRow({ group, onRequest, onCancel }: GroupResultRowProps) {
  const [isBusy, setIsBusy] = useState(false)

  async function run(action: () => Promise<unknown>) {
    setIsBusy(true)
    await action()
    setIsBusy(false)
  }

  const label = STATUS_LABEL[group.status]
  return (
    <ListRow
      title={group.name}
      leading={<GroupAvatar group={group} />}
      description={label ? `${formatMemberCount(group.memberCount)} · ${label}` : formatMemberCount(group.memberCount)}
      actions={isBusy ? <Spinner className="mx-3 text-muted-foreground" /> : <GroupAction group={group} run={run} onRequest={onRequest} onCancel={onCancel} />}
    />
  )
}

function GroupAction({
  group,
  run,
  onRequest,
  onCancel,
}: GroupResultRowProps & { run: (action: () => Promise<unknown>) => Promise<void> }) {
  switch (group.status) {
    case "member":
      return (
        <Link
          href={ROUTES.group(group.id)}
          aria-label={`Ouvrir le groupe ${group.name}`}
          className={buttonVariants({ variant: "ghost", size: "sm", className: "h-9 px-3 text-voice" })}
        >
          Ouvrir
          <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} data-icon="inline-end" />
        </Link>
      )
    case "requested":
      return (
        <Button
          variant="outline"
          size="sm"
          onClick={() => void run(onCancel)}
          aria-label={`Retirer votre demande pour rejoindre ${group.name}`}
          className="h-9 px-3.5"
        >
          Annuler
        </Button>
      )
    case "invited":
    case "none":
      return (
        <Button
          size="sm"
          onClick={() => void run(onRequest)}
          aria-label={
            group.status === "invited" ? `Rejoindre ${group.name}` : `Demander à rejoindre ${group.name}`
          }
          className="h-9 px-3.5"
        >
          <HugeiconsIcon icon={UserAdd01Icon} strokeWidth={2} data-icon="inline-start" />
          {group.status === "invited" ? "Rejoindre" : "Demander"}
        </Button>
      )
  }
}
