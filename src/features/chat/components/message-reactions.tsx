"use client"

import { useRef, useState } from "react"
import { MoreHorizontalCircle01Icon, PencilEdit02Icon, SmilePlusIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, motion } from "motion/react"
import { SlidingNumber } from "@animate-ui/react/primitives/texts/sliding-number"
import {
  ReducedMotionConfig,
  scale,
  spring,
  transition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { AnimateIcon } from "@animate-ui/react/icons"
import { Delete02 } from "@/components/animate-ui/icons/hugeicons/delete-02"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { useLongPress } from "../hooks/use-long-press"
import { REACTION_EMOJIS, type ReactionEmoji } from "../lib/config"
import { formatDuration, formatNameList } from "../lib/format"
import { canReact, findReaction } from "../lib/reactions"
import { formatMoment } from "../lib/replies"
import type { ChatMessage } from "../types"
import { Emoji } from "./emoji"
import { useReactions, type MessageActions, type MessageRemoval } from "./message-actions"
import { hasMessageActions, isOnlyRemoval, MessageMenu } from "./message-menu"
import { ReactionMorePicker } from "./reaction-more-picker"

interface ReactableMessageProps {
  message: ChatMessage
  isOwn: boolean
  currentUserId: string
  onReact: (message: ChatMessage, emoji: ReactionEmoji) => void
  /** Modifier, supprimer, retirer une pièce jointe : ce qui est permis sur ce message. */
  actions: MessageActions | null
  /** Ouvre l'édition du texte, sur place. */
  onEditRequest: () => void
  /** Action toujours visible à côté de la bulle, au plus près d'elle (répondre). */
  sideAction?: React.ReactNode
  children: React.ReactNode
}

const REMOVAL_CONFIRMATIONS: Record<
  MessageRemoval,
  { description: string; confirmLabel: string; buttonLabel: string }
> = {
  unsend: {
    description: "Personne ne l'a encore vu : il disparaîtra sans laisser de trace.",
    confirmLabel: "Supprimer",
    // La corbeille seule ne dit pas tout : jusqu'à quand on peut encore le retirer.
    buttonLabel: "Supprimer · possible tant que personne ne l'a vu",
  },
  moderate: {
    description: "Il disparaîtra pour tous les membres du groupe ; seule restera la mention « Message supprimé ».",
    confirmLabel: "Supprimer pour tous",
    buttonLabel: "Supprimer pour tous",
  },
}

/** Un bouton à côté de la bulle (souris) : discret, il paraît au survol du message. */
const SIDE_BUTTON_CLASS =
  "hidden size-8 place-items-center rounded-full text-muted-foreground outline-none pointer-fine:grid opacity-0 transition-opacity group-hover/reactable:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:opacity-100"

/** Ce qui est ouvert : les réactions, les actions (modifier, supprimer…), ou les deux (appui long). */
interface OpenPanels {
  reactions: boolean
  /**
   * La carte des actions : toutes (appui long, au doigt), ou seulement retirer
   * une pièce jointe (« ••• » à la souris, modifier et supprimer ayant leur bouton).
   */
  actions: false | "all" | "attachments"
}

const CLOSED: OpenPanels = { reactions: false, actions: false }

/**
 * Seuls ses destinataires y réagissent : son auteur voit les réactions, sans
 * pouvoir y réagir lui-même.
 *
 * Rend un message réactif. Réagir et agir sur le message (modifier,
 * supprimer, retirer une pièce jointe) sont deux choses distinctes, jamais
 * mêlées. À la souris, chaque geste a son bouton au survol : 😊 pour
 * réagir, ✏️ pour modifier, 🗑️ pour supprimer (avec confirmation), et
 * « ••• » seulement pour retirer une pièce jointe parmi d'autres. Au doigt,
 * l'appui long ouvre deux cartes séparées : les réactions au-dessus du
 * message, toutes les actions au-dessous.
 * Les réactions s'affichent sous le message.
 */
export function ReactableMessage({
  message,
  isOwn,
  currentUserId,
  onReact,
  actions,
  onEditRequest,
  sideAction,
  children,
}: ReactableMessageProps) {
  const [open, setOpen] = useState<OpenPanels>(CLOSED)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const anchorRef = useRef<HTMLDivElement>(null)
  // Seuls les destinataires réagissent ; l'auteur n'a, au plus, que ses actions.
  const isReactable = (useReactions()?.canReact ?? true) && canReact(message, currentUserId)
  const hasActions = actions !== null && hasMessageActions(actions)
  // Supprimer est la seule action : pas de menu pour un seul choix, la corbeille directement.
  const isRemovalOnly = actions !== null && isOnlyRemoval(actions)
  // Au doigt, pas de boutons au survol : l'appui long ouvre tout ce qui est permis.
  const longPress = useLongPress(() => {
    if (!isReactable && isRemovalOnly) setIsConfirmOpen(true)
    else setOpen({ reactions: isReactable, actions: hasActions && "all" })
  })
  // Celle posée sur tout le message ; celles des moments d'un vocal se gèrent sur son onde.
  const myReaction = findReaction(message.reactions, currentUserId)?.emoji
  const align = isOwn ? "end" : "start"

  /**
   * Ouvrir l'un referme l'autre (à la souris, une chose à la fois) ; fermer
   * l'un ne touche pas à l'autre.
   */
  function toggle(panel: keyof OpenPanels, isOpen: boolean) {
    const opened = panel === "reactions" ? { reactions: true } : { actions: "attachments" as const }
    setOpen((current) => (isOpen ? { ...CLOSED, ...opened } : { ...current, [panel]: false }))
  }

  function requestEdit() {
    setOpen(CLOSED)
    onEditRequest()
  }

  function react(emoji: ReactionEmoji) {
    onReact(message, emoji)
    setOpen(CLOSED)
  }

  function requestRemoval() {
    setOpen(CLOSED)
    setIsConfirmOpen(true)
  }

  /** Lance l'action ; son échec (ex. message vu entre-temps) s'affiche sous le message. */
  function perform(request: () => Promise<string | null>) {
    setActionError(null)
    void request().then(setActionError)
  }

  const confirmation = actions?.removal ? REMOVAL_CONFIRMATIONS[actions.removal] : null

  return (
    <div className="flex w-full flex-col items-start group-data-[align=end]/message:items-end">
      {/* Ajusté au contenu : le bouton du menu se colle au bord de la bulle.
          Pas de loupe ni de menu « copier l'image » d'iOS pendant l'appui long. */}
      <div
        ref={anchorRef}
        {...((isReactable || hasActions) && longPress)}
        className="group/reactable relative flex max-w-full flex-col items-start gap-1 [-webkit-touch-callout:none] group-data-[align=end]/message:items-end"
      >
        {children}
        {/* À côté de la bulle (hors d'elle : la carte garde son dessin intact) : l'action
            propre au message (répondre), toujours là ; au survol de la souris, réagir,
            puis, à part, agir sur le message. */}
        <div
          className={cn(
            "absolute top-1/2 flex -translate-y-1/2 items-center gap-0.5",
            isOwn ? "right-full mr-1 flex-row-reverse" : "left-full ml-1"
          )}
        >
          {sideAction}

          {isReactable && (
            <Popover open={open.reactions} onOpenChange={(isOpen) => toggle("reactions", isOpen)}>
              <PopoverTrigger
                aria-label="Réagir au message"
                title="Réagir"
                className={cn(SIDE_BUTTON_CLASS, "hover:bg-muted hover:text-foreground")}
              >
                <HugeiconsIcon icon={SmilePlusIcon} size={18} strokeWidth={1.8} />
              </PopoverTrigger>
              {/* Au-dessus du message : une pastille d'emojis, rien d'autre. */}
              <PopoverContent anchor={anchorRef} side="top" align={align} className="w-auto rounded-full p-1 shadow-lg">
                <ReactionBar selected={myReaction} onSelect={react} />
              </PopoverContent>
            </Popover>
          )}

          {/* À la souris, chaque action courante a son bouton : modifier, puis supprimer. */}
          {actions?.canEdit && (
            <button
              type="button"
              onClick={requestEdit}
              aria-label="Modifier le message"
              title="Modifier · possible tant que personne ne l'a vu"
              className={cn(SIDE_BUTTON_CLASS, "hover:bg-muted hover:text-foreground")}
            >
              <HugeiconsIcon icon={PencilEdit02Icon} size={17} strokeWidth={1.8} />
            </button>
          )}
          {actions?.removal && (
            <AnimateIcon animateOnHover animateOnTap asChild>
              <button
                type="button"
                onClick={requestRemoval}
                aria-label={REMOVAL_CONFIRMATIONS[actions.removal].buttonLabel}
                title={REMOVAL_CONFIRMATIONS[actions.removal].buttonLabel}
                className={cn(SIDE_BUTTON_CLASS, "hover:bg-destructive/10 hover:text-destructive")}
              >
                <Delete02 size={17} />
              </button>
            </AnimateIcon>
          )}

          {actions && hasActions && (
            <Popover open={open.actions !== false} onOpenChange={(isOpen) => toggle("actions", isOpen)}>
              {/* « ••• » seulement pour retirer une pièce jointe parmi d'autres (une icône
                  par photo encombrerait) ; sinon, la carte ne s'ouvre qu'à l'appui long. */}
              {actions.removableAttachments.length > 0 && (
                <PopoverTrigger
                  aria-label="Retirer une pièce jointe"
                  title="Retirer une pièce jointe"
                  className={cn(SIDE_BUTTON_CLASS, "hover:bg-muted hover:text-foreground")}
                >
                  <HugeiconsIcon icon={MoreHorizontalCircle01Icon} size={18} strokeWidth={1.8} />
                </PopoverTrigger>
              )}
              {/* Une carte à part. Ouverte avec les réactions (appui long), elle se place
                  sous le message : chaque chose à sa place, sans se mêler. */}
              <PopoverContent
                anchor={anchorRef}
                side={open.reactions ? "bottom" : "top"}
                align={align}
                className="flex w-auto flex-col rounded-3xl p-1 shadow-lg"
              >
                <MessageMenu
                  actions={actions}
                  only={open.actions === "attachments" ? "attachments" : undefined}
                  onEdit={requestEdit}
                  onRemove={requestRemoval}
                  onRemoveAttachment={(attachment) => {
                    setOpen(CLOSED)
                    perform(() => actions.removeAttachment(attachment))
                  }}
                />
              </PopoverContent>
            </Popover>
          )}
        </div>
      </div>

      {actions && confirmation && (
        <ConfirmDialog
          open={isConfirmOpen}
          onOpenChange={setIsConfirmOpen}
          title="Supprimer ce message ?"
          description={confirmation.description}
          confirmLabel={confirmation.confirmLabel}
          onConfirm={() => perform(actions.remove)}
        />
      )}
      {actionError && (
        <p role="alert" className="max-w-[85cqw] px-1 text-xs text-destructive">
          {actionError}
        </p>
      )}

      <ReactionChips
        message={message}
        currentUserId={currentUserId}
        onToggle={isReactable ? (emoji) => onReact(message, emoji) : undefined}
      />
    </div>
  )
}

interface ReactionBarProps {
  selected?: ReactionEmoji
  onSelect: (emoji: ReactionEmoji) => void
}

/**
 * Les emojis suggérés entrent en cascade ; « + » ouvre le sélecteur pour
 * un emoji hors raccourcis. Partagée avec le direct (réactions qui s'envolent).
 */
export function ReactionBar({ selected, onSelect }: ReactionBarProps) {
  const pop = useTempoTransition(spring.pop)
  const [active, setActive] = useState<ReactionEmoji | null>(null)

  return (
    <ReducedMotionConfig>
      <div role="group" aria-label="Réactions" className="flex items-center gap-0.5">
        {REACTION_EMOJIS.map((emoji, index) => (
          <motion.button
            key={emoji}
            type="button"
            aria-label={`Réagir avec ${emoji}`}
            aria-pressed={selected === emoji}
            initial={{ opacity: 0, scale: scale.icon, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { ...pop, delay: index * 0.03 } }}
            onPointerEnter={() => setActive(emoji)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(emoji)}
            onBlur={() => setActive(null)}
            onClick={() => onSelect(emoji)}
            className={cn(
              "grid size-10 place-items-center rounded-full outline-none transition-[background-color,scale] duration-200 focus-visible:ring-2 focus-visible:ring-ring/50 pointer-fine:hover:scale-125",
              selected === emoji && "bg-accent"
            )}
          >
            <Emoji emoji={emoji} size={28} animated={active === emoji || selected === emoji} />
          </motion.button>
        ))}
        <motion.div
          initial={{ opacity: 0, scale: scale.icon, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0, transition: { ...pop, delay: REACTION_EMOJIS.length * 0.03 } }}
        >
          <ReactionMorePicker onSelect={onSelect} />
        </motion.div>
      </div>
    </ReducedMotionConfig>
  )
}

interface ReactionGroup {
  emoji: ReactionEmoji
  /** Une entrée par personne : « Léa », ou « Léa à 0:12, 0:42 » pour des moments du vocal. */
  names: string[]
  /** Ma réaction à tout le message (ce que la pastille ajoute ou retire). */
  isMine: boolean
}

/** Qui a donné cet emoji, et où : « Léa », « Léa à 0:12, 0:42 », « Léa, et à 0:42 ». */
function describeReactor(name: string, isWhole: boolean, moments: number[]) {
  if (moments.length === 0) return name
  const times = formatMoment(moments[0]) + moments.slice(1).map((ms) => `, ${formatDuration(ms)}`).join("")
  return isWhole ? `${name}, et ${times}` : `${name} ${times}`
}

/**
 * Réactions regroupées par emoji (suggérés ou libres), une fois par personne,
 * les plus partagées d'abord.
 */
function groupReactions(message: ChatMessage, currentUserId: string): ReactionGroup[] {
  const emojis = [...new Set(message.reactions.map((item) => item.emoji))]
  return emojis
    .map((emoji) => {
      const reactions = message.reactions.filter((item) => item.emoji === emoji)
      const byUser = new Map<string, { name: string; isWhole: boolean; moments: number[] }>()
      for (const { user, atMs } of reactions) {
        const entry = byUser.get(user.id) ?? { name: user.name, isWhole: false, moments: [] }
        if (atMs === undefined) entry.isWhole = true
        else entry.moments.push(atMs)
        byUser.set(user.id, entry)
      }
      return {
        emoji,
        names: [...byUser.values()].map(({ name, isWhole, moments }) =>
          describeReactor(name, isWhole, moments.sort((a, b) => a - b))
        ),
        isMine: findReaction(reactions, currentUserId) !== undefined,
      }
    })
    .filter((group) => group.names.length > 0)
    .sort((a, b) => b.names.length - a.names.length)
}

interface ReactionChipsProps {
  message: ChatMessage
  currentUserId: string
  /** Absent : pastilles à lire seulement (l'auteur voit qui a réagi, sans réagir lui-même). */
  onToggle?: (emoji: ReactionEmoji) => void
}

/**
 * Pastilles sous la bulle : qui a réagi, et comment. Pour un destinataire, un
 * appui ajoute (ou retire) sa propre réaction.
 */
function ReactionChips({ message, currentUserId, onToggle }: ReactionChipsProps) {
  const pop = useTempoTransition(spring.pop)
  const popOut = useTempoTransition(transition.popOut)
  const move = useTempoTransition(spring.reflow)
  const groups = groupReactions(message, currentUserId)

  return (
    <ReducedMotionConfig>
      <ul
        aria-label="Réactions au message"
        // Les pastilles chevauchent le bas de la bulle.
        className={cn("relative z-10 flex flex-wrap gap-1 px-2", groups.length > 0 && "-mt-2")}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {groups.map(({ emoji, names: reactors, isMine }) => {
            const count = reactors.length
            const names = formatNameList(reactors)
            const label = `${emoji} ${count} : ${names}${isMine ? " (vous)" : ""}`
            const chipClassName = cn(
              "flex h-6 items-center gap-1 rounded-full border bg-background px-1.5 text-xs font-semibold shadow-xs ring-2 ring-background",
              // Fond opaque (la pastille chevauche la bulle) : seule la bordure se teinte.
              isMine && "border-voice/60 text-voice"
            )
            const content = (
              <>
                <Emoji emoji={emoji} size={15} />
                {count > 1 && (
                  <span className="tabular-nums">
                    <SlidingNumber number={count} />
                  </span>
                )}
              </>
            )
            return (
              <motion.li
                key={emoji}
                layout="position"
                initial={{ opacity: 0, scale: scale.icon }}
                animate={{ opacity: 1, scale: 1, transition: pop }}
                exit={{ opacity: 0, scale: scale.icon, transition: popOut }}
                transition={move}
              >
                {onToggle ? (
                  <button
                    type="button"
                    aria-pressed={isMine}
                    aria-label={label}
                    title={names}
                    onClick={() => onToggle(emoji)}
                    className={cn(chipClassName, "press outline-none focus-visible:ring-ring/50")}
                  >
                    {content}
                  </button>
                ) : (
                  <span role="img" aria-label={label} title={names} className={chipClassName}>
                    {content}
                  </span>
                )}
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
    </ReducedMotionConfig>
  )
}
