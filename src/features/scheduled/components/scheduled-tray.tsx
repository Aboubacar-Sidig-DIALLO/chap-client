"use client"

import { Clock01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { useNow } from "@/features/social/hooks/use-now"
import { formatScheduledAt } from "../lib/schedule-time"
import type { ScheduledMessage } from "../types"
import { ScheduledItem } from "./scheduled-item"

/**
 * Composant: ScheduledTray
 * Rôle: la pastille « 2 messages programmés · prochain dans 12 min », qui
 * ouvre la liste des messages en attente (visibles par vous seul).
 */
export function ScheduledTray({ messages }: { messages: ScheduledMessage[] }) {
  const now = useNow()
  const next = messages[0]
  if (!next) return null

  const count = messages.length > 1 ? `${messages.length} messages programmés` : "1 message programmé"
  const nextAt = formatScheduledAt(new Date(next.scheduledAt), new Date(now))

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        className="press mx-auto flex max-w-full items-center gap-1.5 rounded-full border bg-background/95 px-3 py-1 text-xs shadow-xs outline-none backdrop-blur transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:bg-muted"
      >
        <HugeiconsIcon icon={Clock01Icon} size={14} strokeWidth={2} aria-hidden className="shrink-0 text-voice" />
        <span className="font-medium">{count}</span>
        <span className="truncate text-muted-foreground">· prochain {nextAt}</span>
      </PopoverTrigger>

      <PopoverContent side="top" align="center" className="w-[min(22rem,calc(100vw-1.5rem))] p-0">
        <header className="flex flex-col gap-1 border-b px-3 pt-3 pb-2">
          <PopoverTitle className="text-sm font-semibold text-foreground">Messages programmés</PopoverTitle>
          <p className="text-xs text-pretty text-muted-foreground">
            Visibles par vous seul. Ils partiront d&apos;eux-mêmes à l&apos;heure prévue, même si vous êtes hors ligne.
          </p>
        </header>
        <ul className="max-h-80 divide-y overflow-y-auto">
          {messages.map((message) => (
            <ScheduledItem key={message.id} message={message} now={now} />
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
