"use client"

import { HourglassIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useNow } from "@/features/social/hooks/use-now"
import { formatDissolution } from "@/features/social/lib/group-lifetime"

/**
 * La règle d'une amitié tempo, avant de l'accepter : jusqu'à quand,
 * le choix secret de garder le lien, et la fin sans bruit sinon.
 */
export function TempoFriendTerms({ expiresAt, inviterName }: { expiresAt: string; inviterName: string }) {
  const now = useNow(60_000)
  const endsAt = formatDissolution(new Date(expiresAt), new Date(now))

  return (
    <section
      aria-label="Amitié tempo"
      className="flex w-full flex-col gap-2 rounded-3xl border border-voice/25 bg-voice/6 p-4 text-left"
    >
      <p className="flex items-center gap-2 font-medium text-voice">
        <HugeiconsIcon icon={HourglassIcon} size={16} strokeWidth={2} aria-hidden />
        Amis jusqu&apos;à {endsAt}
      </p>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-pretty text-muted-foreground marker:text-voice/50">
        <li>1 h avant la fin, chacun choisit en secret de garder le lien.</li>
        <li>Gardé par vous deux : vous restez amis avec {inviterName}.</li>
        <li>Sinon, il s&apos;efface sans bruit, avec la conversation.</li>
      </ul>
    </section>
  )
}
