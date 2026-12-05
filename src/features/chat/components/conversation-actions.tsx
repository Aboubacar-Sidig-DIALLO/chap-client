"use client"

import { useState } from "react"
import { FlashCallSheet, useCanFlashCall } from "@/features/call/components/flash-call-sheet"
import { LiveButton } from "@/features/call/components/live-button"
import { useCall } from "@/features/call/components/call-provider"
import { useMediaQuery } from "@/features/chat/hooks/use-media-query"
import {
  StartRoundTableSheet,
  type StartRoundTable,
} from "@/features/round-table/components/start-round-table"
import { BlockPersonDialog } from "@/features/social/components/block-person-dialog"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import {
  buildConversationActionItems,
  type ConversationActionItem,
  type OpenSheet,
} from "./conversation-action-items"
import {
  ConversationActionsDesktop,
  type DesktopCallAction,
} from "./conversation-actions-desktop"
import { ConversationActionsMobile } from "./conversation-actions-mobile"
import { PodcastSheet, usePodcastAction } from "./podcast-sheet"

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

/**
 * Actions de l'en-tête.
 * Desktop : une capsule Expanding (appel + secondaires, libellé au survol).
 * Mobile : bouton d'appel principal + menu « ⋯ » détaillé.
 * Déjà en appel : le bouton « Appel / Direct » pour y revenir reste à part.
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
  // SSR = pas desktop → bouton d'appel + menu riche (mobile-first).
  const isDesktop = useMediaQuery("(min-width: 768px)")
  const canFlashCall = useCanFlashCall(callRestriction)
  const podcast = usePodcastAction()
  const { call, isInCall, join } = useCall()

  const items = buildConversationActionItems({
    isDirect,
    isSimple,
    isConnected,
    title,
    isBlockedByMe,
    canFlashCall,
    podcast,
    restrictions,
  })

  function select(id: ConversationActionItem["id"]) {
    // Débloquer est immédiat ; le reste s'ouvre dans sa feuille.
    if (id === "unblock") onSetBlocked(false)
    else setOpenSheet(id)
  }

  function sheetProps(sheet: Exclude<OpenSheet, null>) {
    return { open: openSheet === sheet, onOpenChange: (open: boolean) => setOpenSheet(open ? sheet : null) }
  }

  const hasActive = items.some((item) => item.isActive)
  // En appel : LiveButton pour y revenir. Sinon, sur desktop, l'appel est dans la capsule.
  const showStandaloneLive = !isDesktop || isInCall
  // Même règle que LiveButton : pas d'entrée « appeler » si un appel tourne déjà sans vous.
  const desktopCall = desktopCallAction({
    isDesktop,
    isInCall,
    hasOtherParticipants: call.participants.length > 0,
    isDirect,
    isConnected,
    callRestriction,
    onJoin: join,
  })

  return (
    <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
      {showStandaloneLive ? (
        <LiveButton disabled={!isConnected} restriction={callRestriction} />
      ) : null}

      {isDesktop ? (
        <ConversationActionsDesktop
          items={items}
          hasActive={hasActive}
          onSelect={select}
          call={desktopCall}
        />
      ) : items.length > 0 ? (
        <ConversationActionsMobile items={items} hasActive={hasActive} onSelect={select} />
      ) : null}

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

function desktopCallAction({
  isDesktop,
  isInCall,
  hasOtherParticipants,
  isDirect,
  isConnected,
  callRestriction,
  onJoin,
}: {
  isDesktop: boolean
  isInCall: boolean
  hasOtherParticipants: boolean
  isDirect: boolean
  isConnected: boolean
  callRestriction: string | null
  onJoin: () => void
}): DesktopCallAction | null {
  if (!isDesktop || isInCall || hasOtherParticipants) return null

  return {
    label: isDirect ? "Appeler" : "Appel direct",
    disabled: !isConnected || callRestriction !== null,
    onClick: onJoin,
  }
}
