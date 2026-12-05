"use client"

import { useEffect, useEffectEvent } from "react"
import Link from "next/link"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Cancel01Icon, HeartCheckIcon, HourglassIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { ROUTES } from "@/features/auth/lib/routes"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { useFriendshipKeep } from "../hooks/use-friendship-keep"
import type { AnnouncedNotice, HomeNotice } from "../hooks/use-social"
import { useNow } from "../hooks/use-now"
import { conversationHref } from "../lib/conversation"
import { formatCallTime } from "../lib/scheduled-call"
import type { PublicUser } from "../types"

/** Assez long pour lire et agir, assez court pour ne pas encombrer. */
const VISIBLE_MS = 6000

/** Personne à l'origine de l'annonce ; `null` pour ce qui arrive de soi-même (un groupe qui se dissout). */
function authorOf(notice: HomeNotice): PublicUser | null {
  if (notice.type === "message") return notice.from
  return "user" in notice ? notice.user : null
}

/** L'avatar de l'auteur, ou un sablier pour un groupe ou un lien tempo arrivé à son terme. */
function NoticeVisual({ notice }: { notice: HomeNotice }) {
  const author = authorOf(notice)
  if (author && notice.type !== "friend-ended") return <UserAvatar user={{ id: author.id, name: author.name, avatarUrl: author.image ?? undefined }} />
  return (
    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
      <HugeiconsIcon icon={HourglassIcon} size={16} strokeWidth={2} />
    </span>
  )
}

function NoticeText({ notice }: { notice: HomeNotice }) {
  if (notice.type === "group-dissolved") {
    return (
      <>
        Le groupe « {notice.group.name} » s&apos;est dissous, comme prévu
      </>
    )
  }
  const name = <strong className="font-semibold">{authorOf(notice)?.name}</strong>
  switch (notice.type) {
    case "message":
      return notice.conversation.type === "direct" ? (
        <>{name} vous a écrit</>
      ) : notice.conversation.type === "group" && notice.mentioned ? (
        <>
          {name} vous a mentionné dans « {notice.conversation.groupName} »
        </>
      ) : notice.conversation.type === "group" ? (
        <>
          {name} a écrit dans « {notice.conversation.groupName} »
        </>
      ) : (
        <>{name} vous a écrit</>
      )
    case "friend-request":
      if (notice.message) {
        return <span className="line-clamp-2">{name} : « {notice.message} »</span>
      }
      if (notice.hasVoice) {
        return <>{name} vous a envoyé un vocal</>
      }
      return notice.expiresAt ? (
        <>{name} vous propose une amitié tempo</>
      ) : (
        <>{name} vous a envoyé une demande d&apos;ami</>
      )
    case "friend-accepted":
      return <>{name} a accepté votre demande : vous êtes amis !</>
    case "friend-ending":
      return <>Votre lien avec {name} finit bientôt. Le garder ?</>
    case "friend-kept":
      return <>Lien gardé : vous restez amis avec {name} !</>
    case "friend-ended":
      return <>Votre lien avec {name} a pris fin, comme prévu</>
    case "group-invitation":
      return (
        <>
          {name} vous invite à rejoindre « {notice.group.name} »
        </>
      )
    case "invite-accepted":
      return notice.group ? (
        <>
          {name} a rejoint « {notice.group.name} » grâce à votre invitation
        </>
      ) : (
        <>{name} a accepté votre invitation : vous êtes amis !</>
      )
    case "group-join-request":
      return (
        <>
          {name} demande à rejoindre « {notice.group.name} »
        </>
      )
    case "group-join-accepted":
      return (
        <>
          {name} vous a accepté dans « {notice.group.name} »
        </>
      )
    case "group-locked":
      return notice.locked ? (
        <>
          {name} a verrouillé « {notice.group.name} » pour le moment
        </>
      ) : (
        <>
          {name} a déverrouillé « {notice.group.name} »
        </>
      )
    case "group-deleted":
      return (
        <>
          {name} a supprimé le groupe « {notice.group.name} »
        </>
      )
    case "group-call-scheduled":
      return (
        <>
          {name} prévoit {notice.title ? `« ${notice.title} »` : "un appel"} dans « {notice.group.name} »{" "}
          <CallTime at={notice.at} />
        </>
      )
    case "group-call-cancelled":
      return (
        <>
          {name} a annulé l&apos;appel prévu dans « {notice.group.name} »
        </>
      )
  }
}

/** « aujourd'hui à 20:00 » : l'heure de l'appel, dans le fuseau de l'appareil. */
function CallTime({ at }: { at: string }) {
  const now = useNow()
  return <time dateTime={at}>{formatCallTime(new Date(at), new Date(now))}</time>
}

/** « Garder » un lien tempo qui finit bientôt, d'un appui depuis l'annonce. */
function KeepLinkButton({ userId, onDone }: { userId: string; onDone: () => void }) {
  const { setKept, isPending } = useFriendshipKeep(userId)
  return (
    <Button
      size="sm"
      className="h-8 shrink-0"
      disabled={isPending}
      onClick={() => void setKept(true).then(onDone)}
    >
      {isPending ? <Spinner size={14} /> : <HugeiconsIcon icon={HeartCheckIcon} strokeWidth={2} data-icon="inline-start" />}
      Garder
    </Button>
  )
}

/** La conversation à ouvrir depuis l'annonce, s'il y en a une. */
function noticeHref(notice: HomeNotice) {
  switch (notice.type) {
    case "message":
      return conversationHref(notice.conversation)
    case "invite-accepted":
      return notice.group ? ROUTES.group(notice.group.id) : ROUTES.friend(notice.user.id)
    case "friend-kept":
      return ROUTES.friend(notice.user.id)
    case "group-join-accepted":
    case "group-locked":
    case "group-call-scheduled":
    case "group-call-cancelled":
      return ROUTES.group(notice.group.id)
    default:
      return null
  }
}

interface SocialToastProps {
  announced: AnnouncedNotice | null
  onDismiss: () => void
  /** Accepter directement une demande reçue, depuis l'annonce. */
  onAccept: (userId: string) => Promise<unknown>
  /** Afficher le détail d'une invitation de groupe reçue. */
  onOpenInvitation: (groupId: string) => void
}

/**
 * Annonce en haut d'écran d'un événement social (demande reçue, acceptée,
 * invitation dans un groupe). Lue par les lecteurs d'écran ; disparaît d'elle-même.
 */
export function SocialToast({ announced, onDismiss, onAccept, onOpenInvitation }: SocialToastProps) {
  const reduceMotion = useReducedMotion()
  const dismiss = useEffectEvent(onDismiss)

  useEffect(() => {
    if (!announced) return
    const timeout = setTimeout(() => dismiss(), VISIBLE_MS)
    return () => clearTimeout(timeout)
  }, [announced])

  const offset = reduceMotion ? 0 : -16
  const href = announced ? noticeHref(announced.notice) : null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex justify-center px-4 md:top-4 md:justify-end md:px-6"
    >
      <AnimatePresence>
        {announced && (
          <motion.div
            key={announced.id}
            initial={{ opacity: 0, y: offset }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: offset / 2 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-3xl border bg-background/95 p-2.5 pl-3 shadow-xl backdrop-blur-lg"
          >
            <NoticeVisual notice={announced.notice} />
            <p className="min-w-0 flex-1 text-sm">
              <NoticeText notice={announced.notice} />
            </p>
            {href && (
              <Link
                href={href}
                onClick={onDismiss}
                className={buttonVariants({ size: "sm", className: "h-8 shrink-0" })}
              >
                Ouvrir
              </Link>
            )}
            {announced.notice.type === "friend-request" && (
              <Button
                size="sm"
                className="h-8 shrink-0"
                onClick={() => {
                  if (announced.notice.type === "friend-request") void onAccept(announced.notice.user.id)
                  onDismiss()
                }}
              >
                Accepter
              </Button>
            )}
            {announced.notice.type === "friend-ending" && (
              <KeepLinkButton userId={announced.notice.user.id} onDone={onDismiss} />
            )}
            {announced.notice.type === "group-invitation" && (
              <Button
                size="sm"
                className="h-8 shrink-0"
                onClick={() => {
                  if (announced.notice.type === "group-invitation") onOpenInvitation(announced.notice.group.id)
                  onDismiss()
                }}
              >
                Voir
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={onDismiss}
              aria-label="Fermer"
              className="size-8 shrink-0 text-muted-foreground"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
