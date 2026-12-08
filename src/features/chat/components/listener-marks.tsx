"use client"

import { useLayoutEffect, useRef, useState } from "react"
import { HeadphonesIcon, Tick02Icon } from "@hugeicons/core-free-icons"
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
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { formatDuration, formatNameList } from "../lib/format"
import {
  layoutListenStacks,
  MAX_STACK_AVATARS,
  type ListenMark,
  type ListenStack,
} from "../lib/listen-marks"
import { UserAvatar } from "./user-avatar"

interface ListenerMarksProps {
  marks: ListenMark[]
  durationMs: number
}

/**
 * Sous l'onde d'un vocal envoyé dans un petit groupe, de petits avatars posés
 * là où chacun s'est arrêté d'écouter : d'un coup d'œil, qui a tout écouté (au
 * bout, coché) et qui a décroché en route. Celui qui écoute en ce moment avance
 * en direct. Une fine épingle relie chaque pile à son endroit exact de l'onde ;
 * toucher une pile dit qui, et jusqu'où.
 */
export function ListenerMarks({ marks, durationMs }: ListenerMarksProps) {
  const resize = useTempoTransition(spring.height)
  const isShown = marks.length > 0 && durationMs > 0

  return (
    <ReducedMotionConfig>
      <AnimatePresence initial={false}>
        {isShown && (
          <motion.div
            key="listener-marks"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1, transition: resize }}
            exit={{ height: 0, opacity: 0, transition: resize }}
          >
            <StackRow marks={marks} durationMs={durationMs} />
          </motion.div>
        )}
      </AnimatePresence>
    </ReducedMotionConfig>
  )
}

/** La rangée des piles : mesurée, pour que la mise en page tienne dans la largeur réelle de l'onde. */
function StackRow({ marks, durationMs }: ListenerMarksProps) {
  const rowRef = useRef<HTMLUListElement>(null)
  const [width, setWidth] = useState(0)
  const pop = useTempoTransition(spring.pop)
  const popOut = useTempoTransition(transition.popOut)

  // Mesurée avant d'être peinte : les piles apparaissent d'emblée à leur place.
  useLayoutEffect(() => {
    const row = rowRef.current
    if (!row) return
    setWidth(row.clientWidth)
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(row)
    return () => observer.disconnect()
  }, [])

  const stacks = layoutListenStacks(marks, width)

  return (
    <ul aria-label="Où en est chacun" ref={rowRef} className="relative h-6">
      <AnimatePresence initial={false}>
        {stacks.map((stack) => (
          <motion.li
            key={stack.key}
            initial={{ opacity: 0, scale: scale.icon }}
            animate={{ opacity: 1, scale: 1, transition: pop }}
            exit={{ opacity: 0, scale: scale.icon, transition: popOut }}
            className="pointer-events-none absolute inset-0"
          >
            {/* L'épingle : l'endroit exact de l'onde, même quand la pile a dû se décaler. */}
            <span
              aria-hidden
              className="absolute -top-1 h-1.5 w-px -translate-x-1/2 rounded-full bg-current/45 transition-[left] duration-500 ease-out motion-reduce:transition-none"
              style={{ left: `${stack.ratio * 100}%` }}
            />
            <StackButton stack={stack} durationMs={durationMs} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

/** Ce qu'on dit d'un membre : « tout écouté », « en écoute · 0:42 », « arrêté à 0:30 ». */
function describeMark(mark: ListenMark, durationMs: number) {
  const at = formatDuration(mark.ratio * durationMs)
  switch (mark.state) {
    case "done":
      return "Tout écouté"
    case "live":
      return `En écoute · ${at}`
    case "stopped":
      return `Arrêté à ${at}`
  }
}

/** Le titre de la pile : ce qu'ont en commun ceux qui s'y trouvent. */
function stackTitle(stack: ListenStack, durationMs: number) {
  if (stack.isDone) return stack.marks.length > 1 ? `Tout écouté · ${stack.marks.length}` : "Tout écouté"
  if (stack.marks.length === 1) return describeMark(stack.marks[0], durationMs)
  return `${stack.marks.length} membres · vers ${formatDuration(stack.ratio * durationMs)}`
}

/**
 * La couleur de chaque état, celle des cartes vocales (`listen-card`) : ambre
 * arrêté en route, violet en écoute, vert tout écouté. `--mark` la porte ;
 * `--mark-ink`, plus soutenue, garde les icônes lisibles sur sa teinte.
 */
const MARK_TONE: Record<ListenMark["state"], string> = {
  stopped: "[--mark:var(--listen-pending)]",
  live: "[--mark:var(--listen-live)]",
  done: "[--mark:var(--listen-done)]",
}

interface StackButtonProps {
  stack: ListenStack
  durationMs: number
}

/** Une pile d'avatars sous l'onde ; la toucher ouvre le détail de ceux qu'elle rassemble. */
function StackButton({ stack, durationMs }: StackButtonProps) {
  const shown = stack.marks.slice(0, MAX_STACK_AVATARS)
  const hiddenCount = stack.marks.length - shown.length
  const names = formatNameList(stack.marks.map((mark) => mark.user.name))
  const title = stackTitle(stack, durationMs)

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={`${names} : ${title.toLowerCase()}`}
        // Un toucher sur la pile ne déclenche pas le menu du message (appui long).
        onPointerDown={(event) => event.stopPropagation()}
        // Largeur calculée par la mise en page : ce qu'on dessine est exactement ce qui a été rangé.
        style={{ left: stack.left, width: stack.width }}
        className="press pointer-events-auto absolute top-0.5 flex items-center rounded-full outline-none transition-[left] duration-500 ease-out motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-current/40"
      >
        <span className="flex -space-x-1.5">
          {shown.map((mark) => (
            <UserAvatar
              key={mark.user.id}
              user={mark.user}
              className={cn(
                "size-4.5 ring-[1.5px] ring-background *:data-[slot=avatar-fallback]:text-[8px]",
                // Celui qui écoute en ce moment : un anneau qui respire.
                mark.state === "live" && "ring-voice motion-safe:animate-pulse"
              )}
            />
          ))}
        </span>
        {hiddenCount > 0 && (
          <span className="ml-0.5 text-[10px] font-medium tabular-nums opacity-80">+{hiddenCount}</span>
        )}
        {stack.isDone && (
          <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={2.4} aria-hidden className="ml-0.5 shrink-0" />
        )}
      </PopoverTrigger>

      <PopoverContent side="bottom" className="w-72 max-w-[calc(100vw-2rem)] rounded-2xl p-1.5">
        {/* Seul, le membre se présente lui-même : le titre ne sert alors qu'aux lecteurs d'écran. */}
        <PopoverTitle
          className={cn(
            "px-2.5 pt-1.5 pb-1 text-[11px] tracking-wide uppercase",
            stack.marks.length === 1 && "sr-only"
          )}
        >
          {title}
        </PopoverTitle>
        <ul className="flex max-h-72 flex-col overflow-y-auto overscroll-contain">
          {stack.marks.map((mark) => (
            <MarkRow key={mark.user.id} mark={mark} durationMs={durationMs} />
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

/**
 * Un membre, en lecture seule. En haut, son nom et son état — une puce dans la
 * couleur des cartes vocales : point ambre « Arrêté à 0:30 », casque violet
 * « En écoute », coche verte « Tout écouté ». L'état ne se tronque jamais :
 * s'il manque de place, c'est le nom qui se raccourcit. En dessous, une barre
 * qui montre jusqu'où il est allé, et la part écoutée en pourcentage.
 */
function MarkRow({ mark, durationMs }: { mark: ListenMark; durationMs: number }) {
  const percent = Math.round(mark.ratio * 100)

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-xl px-2.5 py-2 [--mark-ink:color-mix(in_oklch,var(--mark)_65%,var(--foreground))]",
        MARK_TONE[mark.state]
      )}
    >
      <UserAvatar user={mark.user} className="size-8" />

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm leading-tight font-medium">{mark.user.name}</span>
          <StateChip mark={mark} durationMs={durationMs} />
        </span>
        <span className="mt-2 flex items-center gap-2">
          <span aria-hidden className="relative h-1 flex-1 overflow-hidden rounded-full bg-muted">
            <span
              className={cn(
                "absolute inset-y-0 left-0 rounded-full bg-(--mark) transition-[width] duration-500 ease-out motion-reduce:transition-none",
                mark.state === "live" && "motion-safe:animate-pulse"
              )}
              // Un repère à 0 % garde un point visible : il a lancé le vocal.
              style={{ width: `max(${percent}%, 0.25rem)` }}
            />
          </span>
          {/* La part écoutée, en chiffres : ils défilent pendant une écoute en direct. */}
          <span className="inline-flex w-10 shrink-0 items-center justify-end text-[11px] font-medium text-muted-foreground tabular-nums">
            <SlidingNumber number={percent} />
            &nbsp;%
          </span>
        </span>
      </span>
    </li>
  )
}

/** L'état d'un membre, en entier : une icône (sa forme dit l'état autant que sa couleur) et son libellé. */
function StateChip({ mark, durationMs }: { mark: ListenMark; durationMs: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1 rounded-full bg-(--mark)/14 py-0.5 pr-2 pl-1.5 text-[11px] font-medium whitespace-nowrap text-(--mark-ink) tabular-nums">
      {mark.state === "stopped" ? (
        <span aria-hidden className="mx-0.5 size-1.5 rounded-full bg-(--mark)" />
      ) : (
        <HugeiconsIcon
          icon={mark.state === "done" ? Tick02Icon : HeadphonesIcon}
          size={12}
          strokeWidth={2.4}
          aria-hidden
          className={cn(mark.state === "live" && "motion-safe:animate-pulse")}
        />
      )}
      {describeMark(mark, durationMs)}
    </span>
  )
}
