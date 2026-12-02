"use client"

import { useState } from "react"
import { HeadphonesIcon, LockIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Play } from "@/components/animate-ui/icons/hugeicons/play"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { LiveDot } from "@/features/call/components/live-dot"
import { Waveform } from "@/features/chat/components/waveform"
import { formatDuration, formatNameList } from "@/features/chat/lib/format"
import type { ChatMessage, Premiere } from "@/features/chat/types"
import { cn } from "@/lib/utils"
import { useTogether } from "./together-provider"

const firstName = (name: string) => name.split(" ")[0]

interface PremiereCardProps {
  message: ChatMessage & { premiere: Premiere }
  isOwn: boolean
}

/**
 * Un vocal « à écouter ensemble », encore scellé : on en voit la durée et
 * la forme d'onde, rien de plus — personne ne peut l'écouter, son auteur
 * compris. Son auteur le lance pour tous ceux qui sont là, au même instant
 * (ou le libère s'il ne veut plus attendre) ; les autres savent qu'il
 * arrivera, et quand son auteur est là.
 */
export function PremiereCard({ message, isOwn }: PremiereCardProps) {
  const { premiere } = message

  return (
    <div
      className={cn(
        "flex w-64 max-w-full flex-col gap-2.5 rounded-2xl bg-linear-to-br from-voice/15 via-voice/6 to-transparent p-3 ring-1 ring-voice/25 ring-inset simple:w-72",
        isOwn ? "rounded-br-md" : "rounded-bl-md"
      )}
    >
      <div className="flex items-center gap-2.5">
        {/* Un petit orbe fermé : la voix est là, elle attend son signal. */}
        <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-voice text-voice-foreground shadow-md shadow-voice/30 simple:size-12">
          <HugeiconsIcon icon={HeadphonesIcon} size={18} strokeWidth={2} aria-hidden />
          <span className="absolute -right-0.5 -bottom-0.5 grid size-4.5 place-items-center rounded-full bg-background text-voice ring-2 ring-background">
            <HugeiconsIcon icon={LockIcon} size={10} strokeWidth={2.6} aria-hidden />
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold simple:text-base">À écouter ensemble</p>
          <p className="text-xs text-muted-foreground tabular-nums simple:text-sm">
            Vocal · {formatDuration(premiere.durationMs)}
          </p>
        </div>
      </div>

      <Waveform aria-hidden levels={premiere.waveform} className="h-7 text-voice opacity-35" />

      {isOwn ? <AuthorActions message={message} /> : <AwaitingNote author={message.author} />}
    </div>
  )
}

/** Chez son auteur : le lancer pour tous, ou le libérer sans écoute. */
function AuthorActions({ message }: { message: ChatMessage }) {
  const together = useTogether()
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  if (message.status !== "sent") {
    return <p className="text-xs text-muted-foreground simple:text-sm">Envoi…</p>
  }
  if (!together) return null
  const { isAvailable, audience, listening, session } = together

  return (
    <div className="flex flex-col gap-1.5">
      {isAvailable ? (
        <Button
          onClick={() => session.start(message.id)}
          className="h-10 w-full gap-2 rounded-full bg-voice text-voice-foreground hover:bg-voice/90 simple:h-12 simple:text-base"
        >
          <Play size={16} fill="currentColor" />
          Lancer pour tous
        </Button>
      ) : (
        <p className="text-xs text-pretty text-muted-foreground simple:text-sm">
          {listening
            ? "Une écoute est en cours : lancez le vôtre juste après."
            : "Personne n'est encore là : lancez-le quand ils arrivent."}
        </p>
      )}
      {isAvailable && (
        <p className="text-center text-xs text-muted-foreground simple:text-sm">
          Avec {formatNameList(audience.map((user) => firstName(user.name)))}, au même instant
        </p>
      )}
      <button
        type="button"
        onClick={() => setIsConfirmOpen(true)}
        className="self-center rounded-full px-2 py-0.5 text-xs text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 simple:text-sm"
      >
        Libérer sans écoute ensemble
      </button>
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title="Libérer ce vocal ?"
        description="Chacun pourra l'écouter quand il voudra, de son côté. Vous ne pourrez plus le lancer pour tous à la fois."
        confirmLabel="Libérer"
        tone="default"
        onConfirm={() => session.release(message.id)}
      />
    </div>
  )
}

/** Chez les autres : qui le lancera, et s'il est là, prêt à le faire. */
function AwaitingNote({ author }: { author: ChatMessage["author"] }) {
  const together = useTogether()
  const isAuthorHere = together?.audience.some((user) => user.id === author.id) ?? false

  return (
    <p className="flex items-center gap-1.5 text-xs text-pretty text-muted-foreground simple:text-sm">
      {isAuthorHere && <LiveDot className="shrink-0" />}
      {isAuthorHere
        ? `${firstName(author.name)} est là : ça peut commencer d'un instant à l'autre`
        : `${firstName(author.name)} le lancera pour tous, au même instant`}
    </p>
  )
}
