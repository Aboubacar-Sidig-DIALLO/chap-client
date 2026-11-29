"use client"

import { useState } from "react"
import { Clock01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimateIcon } from "@animate-ui/react/icons"
import { Delete02 } from "@/components/animate-ui/icons/hugeicons/delete-02"
import { Sent } from "@/components/animate-ui/icons/hugeicons/sent"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { QuoteKindIcon } from "@/features/chat/components/reply-quote"
import { getAttachmentUrl } from "@/features/chat/lib/attachments"
import { formatScheduledAt } from "../lib/schedule-time"
import { describeScheduled } from "../lib/scheduled-preview"
import type { ScheduledMessage } from "../types"
import { useSchedule } from "./schedule-provider"

type PendingAction = "send" | "cancel"

/**
 * Composant: ScheduledItem
 * Rôle: un message en attente — quand il partira, ce qu'il contient, et de
 * quoi l'envoyer tout de suite ou l'annuler (ses fichiers sont alors effacés).
 */
export function ScheduledItem({ message, now }: { message: ScheduledMessage; now: number }) {
  const { cancel, sendNow } = useSchedule()
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [error, setError] = useState<string | null>(null)
  const preview = describeScheduled(message)
  const when = formatScheduledAt(new Date(message.scheduledAt), new Date(now))

  // Réussie, l'action retire le message de la liste (diffusée par le serveur).
  async function run(action: PendingAction) {
    setPending(action)
    setError(null)
    const failure = await (action === "send" ? sendNow : cancel)(message.id)
    setPending(null)
    setError(failure)
  }

  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-voice">
          <HugeiconsIcon icon={Clock01Icon} size={13} strokeWidth={2} aria-hidden className="shrink-0" />
          <time dateTime={message.scheduledAt}>{when}</time>
        </p>
        <p className="flex min-w-0 items-center gap-1.5 text-sm">
          <QuoteKindIcon kind={preview.kind} />
          <span className="truncate">{preview.text}</span>
        </p>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
      {preview.thumbnail && (
        // eslint-disable-next-line @next/next/no-img-element -- miniature d'une pièce jointe servie par l'API
        <img src={getAttachmentUrl(preview.thumbnail)} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
      )}
      <div className="flex shrink-0 items-center">
        <AnimateIcon animateOnHover animateOnTap asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={pending !== null}
            aria-label={`Envoyer maintenant : ${preview.text}`}
            title="Envoyer maintenant"
            onClick={() => void run("send")}
            className="text-muted-foreground hover:text-voice"
          >
            {pending === "send" ? <Spinner size={16} /> : <Sent size={16} />}
          </Button>
        </AnimateIcon>
        <AnimateIcon animateOnHover animateOnTap asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={pending !== null}
            aria-label={`Annuler : ${preview.text}`}
            title="Annuler"
            onClick={() => void run("cancel")}
            className="text-muted-foreground hover:text-destructive"
          >
            {pending === "cancel" ? <Spinner size={16} /> : <Delete02 size={16} />}
          </Button>
        </AnimateIcon>
      </div>
    </li>
  )
}
