"use client"

import Link from "next/link"
import { HeadsetIcon, UserRemove01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { buttonVariants } from "@/components/ui/button"
import { joinCallHref } from "@/features/auth/lib/routes"
import { FlashTimer } from "@/features/call/components/flash-timer"
import { LiveDot } from "@/features/call/components/live-dot"
import { useElapsed } from "@/features/call/hooks/use-elapsed"
import { formatNameList } from "@/features/chat/lib/format"
import type { OngoingCall } from "../types"

/**
 * Groupe : « En appel · Léa et Tom · 3:12 », dans la couleur de la voix.
 * Retiré du direct, on voit toujours qu'il a lieu (et depuis quand), suivi
 * de « Retiré par Léa » : rien n'invite à y entrer.
 */
export function OngoingCallLabel({ call }: { call: OngoingCall }) {
  const elapsed = useElapsed(call.startedAt)
  const names = formatNameList(call.participants.map((user) => user.name.split(" ")[0]))

  if (call.removedBy) {
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <LiveDot />
        <span className="shrink-0 text-voice">
          En appel
          {elapsed && <span className="tabular-nums"> · {elapsed}</span>}
        </span>
        <span aria-hidden className="text-muted-foreground">·</span>
        <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
          <HugeiconsIcon icon={UserRemove01Icon} size={12} strokeWidth={2} aria-hidden className="shrink-0" />
          <span className="truncate">Retiré par {call.removedBy.name.split(" ")[0]}</span>
        </span>
      </span>
    )
  }

  return (
    <CallStatus flash={call.flash}>
      En appel · {names}
      {!call.flash && elapsed && <span className="tabular-nums"> · {elapsed}</span>}
    </CallStatus>
  )
}

/**
 * Ami : « Vous appelle… » tant que ça sonne, puis « En appel · 3:12 » (sans
 * répéter les noms). Appel éclair : sa durée dès la sonnerie, puis le temps restant.
 */
export function FriendCallLabel({ call, isIncoming }: { call: OngoingCall; isIncoming: boolean }) {
  const elapsed = useElapsed(isIncoming || call.flash ? null : call.startedAt)

  return (
    <CallStatus flash={call.flash}>
      {isIncoming ? (call.flash ? "Appel éclair…" : "Vous appelle…") : "En appel"}
      {elapsed && <span className="tabular-nums"> · {elapsed}</span>}
    </CallStatus>
  )
}

/** « En appel · … », suivi, pour un appel éclair, de son minuteur. */
function CallStatus({ flash, children }: { flash: OngoingCall["flash"]; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-voice">
      <LiveDot />
      <span className="truncate">{children}</span>
      {flash && <FlashTimer flash={flash} variant="inline" className="shrink-0" />}
    </span>
  )
}

interface JoinCallLinkProps {
  /** Page de la conversation (ami ou groupe). */
  href: string
  /** Pour les lecteurs d'écran : « Rejoindre l'appel de Café ». */
  label: string
  /** Texte du bouton : « Rejoindre » (groupe) ou « Répondre » (ami qui appelle). */
  children?: React.ReactNode
}

/** Rejoint l'appel en un geste : ouvre la conversation et entre dans l'appel. */
export function JoinCallLink({ href, label, children = "Rejoindre" }: JoinCallLinkProps) {
  return (
    <Link
      href={joinCallHref(href)}
      aria-label={label}
      className={buttonVariants({
        size: "sm",
        className: "h-9 shrink-0 gap-1.5 rounded-full bg-voice px-3.5 text-voice-foreground hover:bg-voice/90",
      })}
    >
      <HugeiconsIcon icon={HeadsetIcon} size={16} strokeWidth={2} aria-hidden />
      {children}
    </Link>
  )
}
