"use client"

import { HourglassIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useNow } from "../hooks/use-now"
import { formatDissolution } from "../lib/group-lifetime"

interface RequestLabelProps {
  direction: "incoming" | "outgoing"
  /** Demande tempo : amis jusqu'à cette date (ISO 8601), une fois acceptée. */
  expiresAt: string | null
}

const LASTING_HINT = {
  incoming: "Acceptez pour devenir amis",
  outgoing: "En attente de sa réponse",
} as const

/**
 * Détail d'une demande d'ami. Tempo : date de fin explicite ; sinon, un
 * rappel court de l'étape suivante.
 */
export function RequestLabel({ direction, expiresAt }: RequestLabelProps) {
  const now = useNow(60_000)
  if (!expiresAt) return LASTING_HINT[direction]

  const endsAt = formatDissolution(new Date(expiresAt), new Date(now))
  return (
    <span
      title={`Demande tempo, jusqu'à ${endsAt}`}
      className="flex min-w-0 items-center gap-1 text-voice"
    >
      <HugeiconsIcon icon={HourglassIcon} size={13} strokeWidth={2} aria-hidden className="shrink-0" />
      <span className="truncate">
        <span className="sr-only">Demande tempo, </span>
        Jusqu&apos;à {endsAt}
      </span>
    </span>
  )
}
