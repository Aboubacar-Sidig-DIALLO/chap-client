"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Clock01Icon, Notification01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ExpandingButtonGroup,
  type ExpandingButtonItem,
} from "@/components/expanding-button-group"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { ROUTES } from "@/features/auth/lib/routes"
import { useMediaQuery } from "@/features/chat/hooks/use-media-query"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { cn } from "@/lib/utils"
import { useQuietMode } from "../hooks/use-quiet-mode"
import { QUIET_ICON } from "../lib/quiet-icon"
import { quietStore } from "../lib/quiet-store"
import { describeUntil, nextMorning } from "../lib/rules"

const HOUR_MS = 60 * 60 * 1000

/** Ancre des réglages des heures calmes, sur la page de profil. */
export const QUIET_SETTINGS_ANCHOR = "heures-calmes"

const timeFormatter = new Intl.DateTimeFormat("fr-FR", { hour: "numeric", minute: "2-digit" })

/**
 * « Ne pas déranger » en un geste.
 * Desktop : capsule Expanding (libellé au survol). Mobile : icône ronde.
 *
 * Mode simplifié : n'apparaît que lorsque le mode calme est actif, pour pouvoir
 * le couper ; le reste du temps, un bouton de moins (les heures calmes restent au profil).
 */
export function QuietModeButton({ className }: { className?: string }) {
  const router = useRouter()
  const { reason, now, state } = useQuietMode()
  const isSimple = useSimpleMode()
  // SSR = pas desktop → icône ronde (mobile-first).
  const isDesktop = useMediaQuery("(min-width: 768px)")
  const [menuOpen, setMenuOpen] = useState(false)

  if (isSimple && !reason) return null

  const isManual = reason?.kind === "manual"
  const morning = nextMorning(now)
  const isMorningTomorrow = morning.toDateString() !== now.toDateString()
  const ariaLabel = reason ? `Mode calme, ${describeUntil(reason, now)}` : "Ne pas déranger"
  const title = reason ? `Mode calme ${describeUntil(reason, now)}` : "Ne pas déranger"

  const menu = (
    <MenuContent side="top" align="end" className={cn("w-72", className)}>
      <div className="flex flex-col gap-1 px-2.5 pt-2 pb-2">
        <p className="flex items-center gap-1.5 font-medium">
          <HugeiconsIcon icon={QUIET_ICON} size={15} strokeWidth={2} aria-hidden className="text-voice" />
          {reason ? `Mode calme ${describeUntil(reason, now)}` : "Ne pas déranger"}
        </p>
        <p className="text-xs text-pretty text-muted-foreground">
          {reason?.kind === "schedule" ? "Selon vos heures calmes de chaque jour. " : ""}
          Rien ne sonne : les vocaux arrivent sans bruit, et le talkie-walkie vous parvient en vocal à écouter plus
          tard.
        </p>
      </div>
      <MenuSeparator />
      {isManual ? (
        <MenuItem onClick={() => void quietStore.setManual(false)}>
          <HugeiconsIcon icon={Notification01Icon} strokeWidth={2} />
          Désactiver
        </MenuItem>
      ) : (
        <>
          <MenuItem onClick={() => void quietStore.setManual(true, new Date(now.getTime() + HOUR_MS))}>
            <HugeiconsIcon icon={Clock01Icon} strokeWidth={2} />
            Pendant 1 heure
          </MenuItem>
          <MenuItem onClick={() => void quietStore.setManual(true, morning)}>
            <HugeiconsIcon icon={Clock01Icon} strokeWidth={2} />
            Jusqu&apos;à {isMorningTomorrow ? "demain " : ""}
            {timeFormatter.format(morning)}
          </MenuItem>
          <MenuItem onClick={() => void quietStore.setManual(true, null)}>
            <HugeiconsIcon icon={QUIET_ICON} strokeWidth={2} />
            Jusqu&apos;à ce que je le désactive
          </MenuItem>
        </>
      )}
      <MenuSeparator />
      <MenuItem onClick={() => router.push(`${ROUTES.profile}#${QUIET_SETTINGS_ANCHOR}`)}>
        <HugeiconsIcon icon={Clock01Icon} strokeWidth={2} />
        Heures calmes chaque jour…
      </MenuItem>
    </MenuContent>
  )

  if (!isDesktop) {
    return (
      <Menu>
        <MenuTrigger
          aria-label={ariaLabel}
          title={title}
          disabled={!state}
          className={cn(
            "press grid size-10 shrink-0 place-items-center rounded-full outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
            reason ? "bg-voice/12 text-voice" : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <HugeiconsIcon icon={QUIET_ICON} size={18} strokeWidth={2} />
        </MenuTrigger>
        {menu}
      </Menu>
    )
  }

  const items: ExpandingButtonItem[] = [
    {
      id: "quiet",
      label: reason ? "Mode calme" : "Ne pas déranger",
      icon: <HugeiconsIcon icon={QUIET_ICON} strokeWidth={2} />,
      disabled: !state,
      onClick: () => setMenuOpen(true),
    },
  ]

  return (
    <div className="relative shrink-0">
      <ExpandingButtonGroup
        items={items}
        size="lg"
        label={ariaLabel}
        className={cn(
          "bg-card shadow-[inset_0_0_0_1px_var(--border)]",
          reason
            ? "text-voice shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--voice)_36%,var(--border))]"
            : "text-muted-foreground"
        )}
      />

      {/* Déclencheur invisible : ancre le menu sous la capsule Expanding. */}
      <Menu open={menuOpen} onOpenChange={setMenuOpen}>
        <MenuTrigger tabIndex={-1} aria-hidden className="pointer-events-none absolute inset-0 opacity-0" />
        {menu}
      </Menu>
    </div>
  )
}

/** « Mode calme jusqu'à 7:00 », sous son nom dans la barre de compte ; sinon `fallback`. */
export function QuietStatus({ fallback }: { fallback: string }) {
  const { reason, now } = useQuietMode()
  if (!reason) return <>{fallback}</>
  return <span className="text-voice">Mode calme {describeUntil(reason, now)}</span>
}
