"use client"

import { useState } from "react"
import {
  FlashIcon,
  MoreVerticalIcon,
  PodcastIcon,
  UserBlock01Icon,
  UserUnlock01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { FlashCallSheet, useCanFlashCall } from "@/features/call/components/flash-call-sheet"
import { LiveButton } from "@/features/call/components/live-button"
import {
  roundTableRestriction,
  StartRoundTableSheet,
  type StartRoundTable,
} from "@/features/round-table/components/start-round-table"
import { ROUND_TABLE_ICON } from "@/features/round-table/lib/round-table"
import { BlockPersonDialog } from "@/features/social/components/block-person-dialog"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { cn } from "@/lib/utils"
import { PodcastSheet, usePodcastAction } from "./podcast-sheet"

/** La feuille ouverte depuis le menu, une à la fois. */
type OpenSheet = "flash-call" | "podcast" | "round-table" | "block" | null

interface ConversationActionsProps {
  isDirect: boolean
  /** Le nom de l'ami ou du groupe. */
  title: string
  isConnected: boolean
  /** Pourquoi appeler vous est interdit ici, ou `null`. */
  callRestriction: string | null
  restrictions: { write: string | null; voice: string | null }
  /** Entre amis : vous l'avez bloqué. */
  isBlockedByMe: boolean
  /** Entre amis : bloquer (`true`) ou débloquer. */
  onSetBlocked: (blocked: boolean) => void
  /** En groupe : lancer un tour de table. */
  onStartRoundTable: StartRoundTable
}

interface ActionItem {
  id: Exclude<OpenSheet, null> | "unblock"
  icon: IconSvgElement
  label: string
  /** Ce que fait l'action, en une ligne ; ou pourquoi elle est indisponible. */
  description: string
  isDisabled?: boolean
  /** L'action est en cours (ex. l'épisode du podcast). */
  isActive?: boolean
  tone?: "default" | "destructive"
}

/**
 * Les actions de l'en-tête, pensées pour le pouce : l'appel, geste principal,
 * reste visible ; le reste (appel éclair, podcast, tour de table, bloquer) se
 * range dans un menu « ⋯ ». Chaque entrée dit ce qu'elle fait — plus besoin de
 * deviner une icône — et ouvre sa feuille, ancrée en bas sur mobile.
 */
export function ConversationActions({
  isDirect,
  title,
  isConnected,
  callRestriction,
  restrictions,
  isBlockedByMe,
  onSetBlocked,
  onStartRoundTable,
}: ConversationActionsProps) {
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null)
  const isSimple = useSimpleMode()
  const canFlashCall = useCanFlashCall(callRestriction)
  const podcast = usePodcastAction()
  const offline = "Disponible une fois connecté"

  const items: ActionItem[] = []
  if (canFlashCall) {
    items.push({
      id: "flash-call",
      icon: FlashIcon,
      label: "Appel éclair",
      description: isConnected ? "Un point rapide, qui se termine tout seul" : offline,
      isDisabled: !isConnected,
    })
  }
  if (podcast.isAvailable) {
    items.push({
      id: "podcast",
      icon: PodcastIcon,
      label: "Mode podcast",
      description: podcast.isActive ? "En cours · touchez pour le gérer" : "Toute la conversation, d’une traite",
      isActive: podcast.isActive,
    })
  }
  if (!isDirect && !isSimple) {
    const restriction = roundTableRestriction({
      voiceRestriction: restrictions.voice,
      writeRestriction: restrictions.write,
    })
    items.push({
      id: "round-table",
      icon: ROUND_TABLE_ICON,
      label: "Tour de table",
      description: restriction ?? (isConnected ? "Poser une question à tout le groupe" : offline),
      isDisabled: restriction !== null || !isConnected,
    })
  }
  if (isDirect) {
    items.push(
      isBlockedByMe
        ? { id: "unblock", icon: UserUnlock01Icon, label: `Débloquer ${title}`, description: "Tout redevient possible entre vous" }
        : {
            id: "block",
            icon: UserBlock01Icon,
            label: `Bloquer ${title}`,
            description: "Plus rien ne passe, dans un sens comme dans l’autre",
            tone: "destructive",
          }
    )
  }

  function select(id: ActionItem["id"]) {
    // Débloquer est immédiat ; le reste s'ouvre dans sa feuille.
    if (id === "unblock") onSetBlocked(false)
    else setOpenSheet(id)
  }

  function sheetProps(sheet: Exclude<OpenSheet, null>) {
    return { open: openSheet === sheet, onOpenChange: (open: boolean) => setOpenSheet(open ? sheet : null) }
  }

  const hasActive = items.some((item) => item.isActive)

  return (
    <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
      <LiveButton disabled={!isConnected} restriction={callRestriction} />

      {items.length > 0 && (
        <Menu>
          <MenuTrigger
            aria-label={hasActive ? "Plus d'actions (podcast en cours)" : "Plus d'actions"}
            className="relative grid size-11 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-popup-open:bg-muted data-popup-open:text-foreground sm:size-9"
          >
            <HugeiconsIcon icon={MoreVerticalIcon} size={20} strokeWidth={2} />
            {/* Une action en cours (le podcast) : un point, pour la retrouver. */}
            {hasActive && (
              <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-read ring-2 ring-background sm:top-1 sm:right-1" />
            )}
          </MenuTrigger>
          <MenuContent className="w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl p-1.5">
            {items.map((item, index) => (
              <div key={item.id}>
                {/* Bloquer se tient à part, sous un trait : on ne le touche pas par mégarde. */}
                {item.tone === "destructive" && index > 0 && <MenuSeparator />}
                <ActionMenuItem item={item} onSelect={() => select(item.id)} />
              </div>
            ))}
          </MenuContent>
        </Menu>
      )}

      {canFlashCall && <FlashCallSheet {...sheetProps("flash-call")} />}
      {podcast.isAvailable && <PodcastSheet {...sheetProps("podcast")} />}
      {!isDirect && (
        <StartRoundTableSheet
          {...sheetProps("round-table")}
          voiceRestriction={restrictions.voice}
          writeRestriction={restrictions.write}
          onStart={onStartRoundTable}
        />
      )}
      {isDirect && <BlockPersonDialog {...sheetProps("block")} name={title} onConfirm={() => onSetBlocked(true)} />}
    </div>
  )
}

/** Une entrée du menu : l'icône dans sa pastille, le nom, et ce qu'elle fait. */
function ActionMenuItem({ item, onSelect }: { item: ActionItem; onSelect: () => void }) {
  const isDestructive = item.tone === "destructive"

  return (
    <MenuItem
      tone={item.tone}
      disabled={item.isDisabled}
      onClick={onSelect}
      className="min-h-14 gap-3 rounded-xl px-2 py-2 [&_svg]:size-[18px] sm:min-h-12"
    >
      <span
        aria-hidden
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl",
          isDestructive ? "bg-destructive/10" : item.isActive ? "bg-read/12 [&_svg]:text-read" : "bg-muted"
        )}
      >
        <HugeiconsIcon icon={item.icon} strokeWidth={2} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{item.label}</span>
        <span
          className={cn(
            "truncate text-xs",
            isDestructive ? "text-destructive/70" : item.isActive ? "text-read" : "text-muted-foreground"
          )}
        >
          {item.description}
        </span>
      </span>
    </MenuItem>
  )
}
