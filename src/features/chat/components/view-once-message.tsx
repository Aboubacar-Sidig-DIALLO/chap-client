"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { AnimateIcon } from "@animate-ui/react/icons"
import { blur, transition, useTempoTransition } from "@animate-ui/react/utils/motion"
import {
  Attachment01Icon,
  File02Icon,
  Image01Icon,
  Message01Icon,
  Mic01Icon,
  Video01Icon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Swap } from "@/components/motion/swap"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import { formatNameList } from "../lib/format"
import {
  loadViewOnceFiles,
  releaseViewOnceFiles,
  summarizeViewOnce,
  type OpenedFile,
} from "../lib/view-once"
import type { ChatMessage, ViewOnce, ViewOnceKind } from "../types"
import { MessageBubble } from "./message-bubble"
import { useOpenViewOnce, useRevealedText } from "./message-actions"
import { MessageText } from "./message-text"
import { ViewOnceIcon } from "./view-once-icon"
import { ViewOnceViewer } from "./view-once-viewer"
import { useVoicePlayback } from "./voice-playback"

const KIND_ICONS: Record<ViewOnceKind, IconSvgElement> = {
  text: Message01Icon,
  voice: Mic01Icon,
  image: Image01Icon,
  video: Video01Icon,
  file: File02Icon,
}

/** Délai maximal entre la fermeture de la visionneuse et l'oubli de son contenu. */
const VIEWER_EXIT_GRACE_MS = 1500

const CARD_CLASS = "flex w-64 max-w-full items-center gap-2.5 rounded-2xl py-2 pr-3 pl-2 text-left"

interface ViewOnceMessageProps {
  message: ChatMessage & { viewOnce: ViewOnce }
  isOwn: boolean
  currentUserId: string
}

/**
 * Un message à vue unique dans la conversation. Son contenu n'y est jamais :
 * - reçu, une carte invite à l'ouvrir ; on ne l'ouvre qu'une fois, puis il
 *   ne reste que sa trace (« Photo vue ») ;
 * - envoyé, la carte dit qui l'a déjà ouvert, et son auteur le rouvre à
 *   volonté : la restriction ne vaut que pour ses destinataires.
 *
 * Un texte se dévoile sur place, dans sa bulle, et s'y lit tant qu'on reste
 * dans la conversation : la quitter l'efface (il ne vivait qu'en mémoire).
 * Une pièce jointe s'ouvre en deux temps : le serveur confirme l'ouverture
 * (un instant, sur la carte), puis la visionneuse s'ouvre et le contenu s'y
 * dévoile une fois téléchargé. Fermer pendant le téléchargement l'interrompt.
 */
export function ViewOnceMessage({ message, isOwn, currentUserId }: ViewOnceMessageProps) {
  const { viewOnce } = message
  const summary = summarizeViewOnce(viewOnce.items)
  const { modeLabel } = summary
  const openViewOnce = useOpenViewOnce()
  /** Un texte ouvert ici, encore lisible tant qu'on n'a pas quitté la conversation. */
  const revealedText = useRevealedText(message.id)
  const playback = useVoicePlayback()
  const fade = useTempoTransition(transition.fade)

  /** Le serveur confirme l'ouverture. */
  const [isConfirming, setIsConfirming] = useState(false)
  /** La visionneuse est demandée ouverte… */
  const [isViewerOpen, setIsViewerOpen] = useState(false)
  /** …et reste montée le temps de sa sortie. */
  const [isViewerMounted, setIsViewerMounted] = useState(false)
  /** Le contenu, en mémoire uniquement, jusqu'à la fin de sa disparition à l'écran. */
  const [files, setFiles] = useState<OpenedFile[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const loadingRef = useRef<AbortController | null>(null)

  const hasOpened = viewOnce.openedBy.some((user) => user.id === currentUserId)
  // La restriction ne vaut que pour les destinataires : son auteur le rouvre à volonté.
  const canOpen = (isOwn || !hasOpened) && message.status === "sent" && openViewOnce !== null
  /** Auteur : son texte, ouvert, se replie d'un geste et se rouvre sans repasser par le serveur. */
  const [isOwnTextHidden, setIsOwnTextHidden] = useState(false)

  // Contenu remplacé, visionneuse fermée ou message disparu : il quitte la mémoire.
  useEffect(() => (files ? () => releaseViewOnceFiles(files) : undefined), [files])

  // Message disparu pendant le téléchargement : on l'interrompt.
  useEffect(() => () => loadingRef.current?.abort(), [])

  // Filet de sécurité : fermée, la visionneuse ne garde rien au-delà de sa sortie.
  useEffect(() => {
    if (isViewerOpen || !isViewerMounted) return
    const timeout = setTimeout(unmountViewer, VIEWER_EXIT_GRACE_MS)
    return () => clearTimeout(timeout)
  }, [isViewerOpen, isViewerMounted])

  function unmountViewer() {
    setIsViewerMounted(false)
    setFiles(null)
  }

  async function open() {
    if (!canOpen || isConfirming) return
    // Son propre texte, déjà là : il se redéplie, simplement.
    if (isOwn && revealedText !== null) {
      setIsOwnTextHidden(false)
      return
    }
    setIsConfirming(true)
    setError(null)
    // Un seul son à la fois : le vocal en cours de lecture se met en pause.
    if (playback.nowPlaying?.isPlaying) playback.toggleNowPlaying()

    const response = await openViewOnce(message.id)
    setIsConfirming(false)
    if (!response.ok) {
      setError(response.error)
      return
    }
    // Un texte n'a pas de visionneuse : il se dévoile dans sa bulle (`revealedText`).
    if (summary.kind === "text") {
      setIsOwnTextHidden(false)
      return
    }

    const controller = new AbortController()
    loadingRef.current = controller
    setIsViewerMounted(true)
    setIsViewerOpen(true)
    try {
      setFiles(await loadViewOnceFiles(response.files, { signal: controller.signal }))
    } catch (cause) {
      // Fermée avant la fin : rien à signaler, l'utilisateur l'a voulu.
      if (controller.signal.aborted) return
      setIsViewerOpen(false)
      setError(cause instanceof Error ? cause.message : "Ouverture impossible")
    } finally {
      if (loadingRef.current === controller) loadingRef.current = null
    }
  }

  function closeViewer() {
    loadingRef.current?.abort()
    setIsViewerOpen(false)
  }

  const icon = summary.kind ? KIND_ICONS[summary.kind] : Attachment01Icon
  const isTextShown = revealedText !== null && !(isOwn && isOwnTextHidden)
  const state = isTextShown ? "revealed" : isOwn ? "own" : hasOpened ? "opened" : "closed"
  /** Côté auteur : qui l'a déjà ouvert (« Lu par Léa »), ou « Pas encore lu ». */
  const receipt =
    viewOnce.openedBy.length > 0
      ? `${summary.copy.doneBy} ${formatNameList(viewOnce.openedBy.map((user) => user.name))}`
      : summary.copy.pending

  return (
    <div
      data-status={message.status}
      className="flex max-w-[85cqw] flex-col items-start gap-1 transition-opacity data-[status=sending]:opacity-60 group-data-[align=end]/message:items-end sm:max-w-[75cqw]"
    >
      <Swap swapKey={state} className="max-w-full">
        {/* Son propre message : la restriction n'est que pour les autres, il se rouvre à volonté. */}
        {state === "own" && (
          <AnimateIcon animateOnHover animateOnTap asChild>
            <button
              type="button"
              onClick={() => void open()}
              disabled={!canOpen || isConfirming}
              aria-busy={isConfirming}
              aria-label={`${summary.copy.open} votre message : ${summary.title}, ${modeLabel.toLowerCase()} pour ses destinataires. ${receipt}.`}
              className={cn(
                CARD_CLASS,
                "press w-72 rounded-br-md bg-primary text-primary-foreground outline-none [--press-scale:0.985] hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default"
              )}
            >
              <KindDisc icon={icon} isBusy={isConfirming} className="bg-primary-foreground/15" />
              <CardText title={summary.title} detail={receipt} modeLabel={modeLabel} />
              <span aria-hidden className="shrink-0 rounded-full bg-primary-foreground/15 px-2.5 py-1 text-xs font-medium">
                {summary.copy.open}
              </span>
            </button>
          </AnimateIcon>
        )}

        {state === "revealed" && revealedText !== null && (
          <RevealedText
            text={revealedText}
            message={message}
            currentUserId={currentUserId}
            own={isOwn ? { modeLabel, receipt, onHide: () => setIsOwnTextHidden(true) } : null}
          />
        )}

        {state === "opened" && (
          <p
            className={cn(
              CARD_CLASS,
              "rounded-bl-md border border-dashed py-2.5 pl-3 text-sm text-muted-foreground"
            )}
          >
            <HugeiconsIcon icon={ViewOffSlashIcon} size={16} strokeWidth={2} aria-hidden />
            <span className="min-w-0 flex-1 truncate">
              {summary.copy.opened(viewOnce.items.length)}
            </span>
            <span className="text-[11px] opacity-80">Effacé</span>
          </p>
        )}

        {state === "closed" && (
          <AnimateIcon animateOnHover animateOnTap asChild>
            <button
              type="button"
              onClick={() => void open()}
              disabled={!canOpen || isConfirming}
              aria-busy={isConfirming}
              aria-label={`${summary.copy.open} : ${summary.title}, ${modeLabel.toLowerCase()}. Il s'effacera ensuite.`}
              className={cn(
                CARD_CLASS,
                "group/once press rounded-bl-md bg-muted outline-none [--press-scale:0.985] hover:bg-muted/80 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default"
              )}
            >
              <SealedDisc icon={icon} isBusy={isConfirming} />
              <CardText
                title={summary.title}
                detail={`Touchez pour ${summary.copy.open.toLowerCase()}`}
                modeLabel={modeLabel}
              />
            </button>
          </AnimateIcon>
        )}
      </Swap>

      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            key="error"
            role="alert"
            initial={{ opacity: 0, filter: blur.icon }}
            animate={{ opacity: 1, filter: "blur(0px)", transition: fade }}
            exit={{ opacity: 0, filter: blur.icon, transition: fade }}
            className="px-1 text-xs text-destructive"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      {isViewerMounted && (
        <ViewOnceViewer
          files={files}
          total={viewOnce.items.length}
          author={message.author}
          modeLabel={modeLabel}
          isAuthor={isOwn}
          open={isViewerOpen}
          onClose={closeViewer}
          // Évaporé à l'écran : il quitte aussi la mémoire.
          onExited={unmountViewer}
        />
      )}
    </div>
  )
}

/** Pas de copie : un texte à vue unique n'est pas fait pour être gardé. */
function preventCopy(event: React.ClipboardEvent) {
  event.preventDefault()
}

/** Son propre texte à lecture unique, ouvert : ce que l'auteur en voit en plus. */
interface OwnTextInfo {
  modeLabel: string
  /** « Lu par Léa », « Pas encore lu ». */
  receipt: string
  /** Le replier (il se rouvre d'un geste). */
  onHide: () => void
}

/**
 * Le texte, ouvert : il sort du flou dans sa bulle.
 * - Reçu : liseré de la vue unique, rappel qu'il s'effacera dès qu'on
 *   quittera la conversation ; ni sélection ni copie.
 * - Envoyé (`own`) : c'est le vôtre, aucune restriction ; la bulle dit qui
 *   l'a lu et se replie d'un geste.
 */
function RevealedText({
  text,
  message,
  currentUserId,
  own,
}: {
  text: string
  message: ChatMessage
  currentUserId: string
  own: OwnTextInfo | null
}) {
  const reveal = useTempoTransition(transition.disclosure)
  const isOwn = own !== null

  return (
    <MessageBubble
      isOwn={isOwn}
      status="sent"
      isMentioningYou={!isOwn && message.mentions?.some((user) => user.id === currentUserId)}
      onCopy={isOwn ? undefined : preventCopy}
      onCut={isOwn ? undefined : preventCopy}
      className={cn("flex flex-col gap-1.5", !isOwn && "ring-1 ring-read/30 ring-inset select-none")}
    >
      <motion.span
        initial={{ opacity: 0, filter: "blur(10px)" }}
        animate={{ opacity: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
        transition={{ ...reveal, duration: 0.6 }}
      >
        <MessageText content={text} mentions={message.mentions} currentUserId={currentUserId} isOwn={isOwn} />
      </motion.span>
      {own ? (
        <span className="flex items-center gap-2 text-[11px] leading-tight text-primary-foreground/80">
          <span className="flex min-w-0 flex-1 items-center gap-1">
            <ViewOnceIcon size={12} />
            <span className="truncate">
              {own.modeLabel} · {own.receipt}
            </span>
          </span>
          <button
            type="button"
            onClick={own.onHide}
            className="press -my-1 shrink-0 rounded-full px-2 py-1 font-medium text-primary-foreground outline-none hover:bg-primary-foreground/15 focus-visible:ring-2 focus-visible:ring-primary-foreground/50"
          >
            Masquer
          </button>
        </span>
      ) : (
        <span className="flex items-center gap-1 text-[11px] leading-tight text-read">
          <ViewOnceIcon size={12} />
          S&apos;effacera quand vous quitterez la conversation
        </span>
      )}
    </MessageBubble>
  )
}

/**
 * Le contenu, encore scellé : l'icône de son genre, entourée du cercle en
 * pointillés de la vue unique, qui tourne doucement (plus vite au survol).
 */
function SealedDisc({ icon, isBusy }: { icon: IconSvgElement; isBusy: boolean }) {
  return (
    <span className="relative grid size-10 shrink-0 place-items-center">
      <span
        aria-hidden
        className="absolute -inset-0.75 rounded-full border-[1.5px] border-dashed border-read/70 motion-safe:animate-[spin_12s_linear_infinite] motion-safe:group-hover/once:animate-[spin_4s_linear_infinite]"
      />
      <KindDisc icon={icon} isBusy={isBusy} className="bg-read text-white shadow-sm" />
    </span>
  )
}

function KindDisc({
  icon,
  isBusy = false,
  className,
}: {
  icon: IconSvgElement
  isBusy?: boolean
  className?: string
}) {
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", className)}>
      {isBusy ? <Spinner size={18} /> : <HugeiconsIcon icon={icon} size={18} strokeWidth={2} aria-hidden />}
    </span>
  )
}

function CardText({ title, detail, modeLabel }: { title: string; detail: string; modeLabel: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-medium tabular-nums">{title}</span>
      <span className="flex items-center gap-1 text-[11px] opacity-80">
        <ViewOnceIcon size={12} />
        <span className="truncate">
          {modeLabel} · {detail}
        </span>
      </span>
    </span>
  )
}
