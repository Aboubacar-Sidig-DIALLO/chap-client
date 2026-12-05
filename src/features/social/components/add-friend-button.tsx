"use client"

import { ArrowDown01Icon, HourglassIcon, UserAdd01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuTrigger } from "@/components/ui/menu"
import { cn } from "@/lib/utils"
import { useNow } from "../hooks/use-now"
import { formatDissolution, friendshipLifetimeChoices } from "../lib/group-lifetime"
import { LIFETIME_ICONS } from "./lifetime-icons"

interface AddFriendButtonProps {
  name: string
  /** `null` : ami pour de bon ; sinon tempo, jusqu'à cette date (ISO 8601). */
  onAdd: (expiresAt: string | null) => void
}

/**
 * « Ajouter » d'un appui, pour de bon ; le sablier à côté propose d'être
 * amis tempo (ce soir, 24 h, le week-end, une semaine ou un mois), chaque
 * durée avec sa date de fin.
 */
export function AddFriendButton({ name, onAdd }: AddFriendButtonProps) {
  const now = new Date(useNow(60_000))
  const choices = friendshipLifetimeChoices(now)

  return (
    <div className="flex items-center">
      <Button size="sm" onClick={() => onAdd(null)} className="h-9 rounded-r-none px-3.5">
        <HugeiconsIcon icon={UserAdd01Icon} strokeWidth={2} data-icon="inline-start" />
        Ajouter
      </Button>
      <Menu>
        <MenuTrigger
          aria-label={`Ajouter ${name} en ami tempo`}
          title="Ami tempo"
          className={cn(
            buttonVariants({ size: "sm" }),
            "h-9 gap-0.5 rounded-l-none border-l border-primary-foreground/20 px-2"
          )}
        >
          <HugeiconsIcon icon={HourglassIcon} size={15} strokeWidth={2} aria-hidden />
          <HugeiconsIcon icon={ArrowDown01Icon} size={12} strokeWidth={2.5} aria-hidden />
        </MenuTrigger>
        <MenuContent>
          <MenuGroup>
            <MenuGroupLabel>Ami tempo</MenuGroupLabel>
            {choices.map((choice) => (
              // La date est fixée au choix : la demande promet exactement ce qu'elle affiche.
              <MenuItem key={choice.id} onClick={() => onAdd(choice.date.toISOString())}>
                <HugeiconsIcon icon={LIFETIME_ICONS[choice.id]} strokeWidth={2} />
                <span className="flex-1">{choice.label}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatDissolution(choice.date, now)}
                </span>
              </MenuItem>
            ))}
          </MenuGroup>
          <p className="max-w-60 px-2.5 pt-1 pb-1.5 text-xs text-pretty text-muted-foreground">
            Il s&apos;efface à la fin, sauf si vous le gardez tous les deux.
          </p>
        </MenuContent>
      </Menu>
    </div>
  )
}
