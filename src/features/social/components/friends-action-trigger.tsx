import type { IconSvgElement } from "@hugeicons/react"
import { HugeiconsIcon } from "@hugeicons/react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Déclencheur du bandeau Amis.
 * Mobile : icône + libellé. Desktop : icône seule, libellé en pastille sous le bouton au survol.
 */
export const friendsActionTriggerClass = buttonVariants({
  variant: "ghost",
  size: "sm",
  className: cn(
    "group/friends-action relative h-9 gap-1.5 px-2.5 text-voice",
    "md:size-8 md:justify-center md:gap-0 md:p-0 md:rounded-xl",
    "md:hover:bg-voice/10 md:hover:text-voice",
    "md:focus-visible:bg-voice/10 md:focus-visible:text-voice"
  ),
})

interface FriendsActionLabelProps {
  children: React.ReactNode
}

/**
 * Libellé visible sur mobile ; pastille flottante sous l’icône au survol / focus sur desktop.
 * Hors flux : aucun chevauchement entre boutons.
 */
export function FriendsActionLabel({ children }: FriendsActionLabelProps) {
  return (
    <>
      <span className="md:hidden">{children}</span>
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute top-[calc(100%+6px)] left-1/2 z-50 hidden -translate-x-1/2 md:block",
          "rounded-lg bg-foreground px-2 py-1 text-[11px] leading-none font-medium whitespace-nowrap text-background shadow-md",
          "origin-top scale-95 opacity-0 transition-[opacity,transform] duration-150 ease-out",
          "group-hover/friends-action:scale-100 group-hover/friends-action:opacity-100",
          "group-focus-visible/friends-action:scale-100 group-focus-visible/friends-action:opacity-100"
        )}
      >
        {children}
      </span>
    </>
  )
}

interface FriendsActionIconProps {
  icon: IconSvgElement
}

export function FriendsActionIcon({ icon }: FriendsActionIconProps) {
  return <HugeiconsIcon icon={icon} strokeWidth={2} className="size-4 shrink-0" />
}
