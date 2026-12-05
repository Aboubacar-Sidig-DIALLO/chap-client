"use client"

import { HeartCheckIcon, Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { LifetimeCountdown } from "@/features/social/components/lifetime-countdown"
import { useFriendshipKeep } from "@/features/social/hooks/use-friendship-keep"
import { useLifetimeCountdown } from "@/features/social/hooks/use-lifetime-countdown"
import { cn } from "@/lib/utils"

interface FriendshipLifetimeBannerProps {
  friendId: string
  friendName: string
  /** Fin du lien tempo (ISO 8601). */
  expiresAt: string
  /** Vous avez choisi de garder le lien. */
  isKept: boolean
}

/**
 * Ami tempo : le temps qu'il reste au lien, et le choix secret de le
 * garder (on peut se raviser jusqu'au bout). Gardé des deux côtés, il dure et
 * la bannière disparaît. La dernière heure, elle passe à l'ambre.
 */
export function FriendshipLifetimeBanner({ friendId, friendName, expiresAt, isKept }: FriendshipLifetimeBannerProps) {
  const { phase, isOver } = useLifetimeCountdown(expiresAt)
  const { setKept, isPending, error } = useFriendshipKeep(friendId)
  const isEnding = phase !== "calm"

  return (
    <section
      aria-label="Amitié tempo"
      className={cn(
        "flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b px-4 py-1.5 text-xs transition-colors duration-500",
        isEnding ? "bg-amber-500/10" : "bg-voice/6"
      )}
    >
      <p className="flex items-center gap-1.5 text-muted-foreground">
        Tempo
        <span aria-hidden>·</span>
        <LifetimeCountdown expiresAt={expiresAt} />
      </p>
      {!isOver && (
        <Button
          size="sm"
          variant={isKept ? "ghost" : "outline"}
          aria-pressed={isKept}
          aria-label={isKept ? "Lien gardé : toucher pour vous raviser" : `Garder le lien avec ${friendName}`}
          disabled={isPending}
          onClick={() => void setKept(!isKept)}
          title={
            isKept
              ? `Gardé : si ${friendName} le garde aussi, vous restez amis. Touchez pour vous raviser.`
              : `Personne ne saura que vous l'avez gardé, sauf si ${friendName} le garde aussi.`
          }
          className={cn("h-7 rounded-full px-2.5 text-xs", isKept && "text-voice")}
        >
          {isPending ? (
            <Spinner size={12} />
          ) : (
            <HugeiconsIcon icon={isKept ? Tick02Icon : HeartCheckIcon} strokeWidth={2} data-icon="inline-start" />
          )}
          {isKept ? "Gardé" : "Garder"}
        </Button>
      )}
      {error && (
        <p role="alert" className="w-full text-center text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}
