"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/** Largeur du dégradé qui estompe un bord, quand il reste du contenu de ce côté (px). */
const FADE_PX = 28
/** En deçà, un appui qui bouge un peu reste un clic ; au-delà, on fait glisser la rangée (px). */
const DRAG_THRESHOLD_PX = 5

/** Un appui de souris sur la rangée : d'où il part, et s'il est devenu un glissement. */
interface Drag {
  pointerId: number
  startX: number
  startScroll: number
  isDragging: boolean
}

interface HorizontalScrollProps {
  /** Ce que contient la rangée, lu par les lecteurs d'écran (« Suggestions de questions »). */
  label: string
  /** Classes de la rangée elle-même (espacements, marges). */
  className?: string
  children: React.ReactNode
}

/**
 * Une rangée qui défile horizontalement, partout : au doigt et au pavé
 * tactile (nativement), à la molette (son défilement vertical devient
 * horizontal tant qu'il reste du contenu dans ce sens), et en l'attrapant au
 * curseur pour la faire glisser. Un bord s'estompe tant qu'il reste quelque
 * chose de ce côté.
 * Au clavier, chaque élément atteint par Tab vient de lui-même à l'écran.
 */
export function HorizontalScroll({ label, className, children }: HorizontalScrollProps) {
  const rowRef = useRef<HTMLDivElement>(null)
  /** Ce qui dépasse : à gauche (`start`), à droite (`end`). */
  const [overflow, setOverflow] = useState({ start: false, end: false })

  useEffect(() => {
    const row = rowRef.current
    if (!row) return

    function measure() {
      if (!row) return
      const start = row.scrollLeft > 1
      const end = row.scrollLeft + row.clientWidth < row.scrollWidth - 1
      setOverflow((current) => (current.start === start && current.end === end ? current : { start, end }))
    }

    // Molette d'une souris : elle ne défile que verticalement. Tant que la rangée peut
    // défiler dans ce sens, elle prend le geste ; arrivée au bout, la page reprend la main.
    function handleWheel(event: WheelEvent) {
      if (!row || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      const max = row.scrollWidth - row.clientWidth
      const next = Math.min(max, Math.max(0, row.scrollLeft + event.deltaY))
      if (max <= 0 || next === row.scrollLeft) return
      event.preventDefault()
      row.scrollLeft = next
    }

    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(row)
    row.addEventListener("scroll", measure, { passive: true })
    row.addEventListener("wheel", handleWheel, { passive: false })
    return () => {
      resize.disconnect()
      row.removeEventListener("scroll", measure)
      row.removeEventListener("wheel", handleWheel)
    }
  }, [])

  // Attraper la rangée au curseur et la faire glisser, comme au doigt (souris seulement :
  // le doigt et le pavé tactile défilent déjà nativement).
  const dragRef = useRef<Drag | null>(null)
  /** Un glissement vient de finir sur un élément : son clic ne doit pas le choisir. */
  const justDraggedRef = useRef(false)
  const [isDragging, setIsDragging] = useState(false)
  const canScroll = overflow.start || overflow.end

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    const row = rowRef.current
    if (!row || !canScroll || event.pointerType !== "mouse" || event.button !== 0) return
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: row.scrollLeft,
      isDragging: false,
    }
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const row = rowRef.current
    const drag = dragRef.current
    if (!row || drag?.pointerId !== event.pointerId) return

    const distance = event.clientX - drag.startX
    if (!drag.isDragging) {
      if (Math.abs(distance) < DRAG_THRESHOLD_PX) return
      // C'est un glissement : la rangée suit le curseur, même s'il en sort.
      drag.isDragging = true
      row.setPointerCapture(event.pointerId)
      setIsDragging(true)
    }
    row.scrollLeft = drag.startScroll - distance
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (drag?.pointerId !== event.pointerId) return
    dragRef.current = null
    setIsDragging(false)
    if (!drag.isDragging) return
    // Le clic éventuel suit aussitôt le relâchement ; passé cet instant, les clics comptent de nouveau.
    justDraggedRef.current = true
    setTimeout(() => {
      justDraggedRef.current = false
    }, 0)
  }

  /** Le clic qui termine un glissement n'en est pas un : rien n'est choisi. */
  function handleClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (!justDraggedRef.current) return
    justDraggedRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  const mask = `linear-gradient(to right, ${overflow.start ? "transparent" : "black"}, black ${FADE_PX}px, black calc(100% - ${FADE_PX}px), ${overflow.end ? "transparent" : "black"})`

  return (
    <div
      ref={rowRef}
      role="group"
      aria-label={label}
      style={{ maskImage: mask, WebkitMaskImage: mask }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClickCapture={handleClickCapture}
      // Un glissement ne doit ni sélectionner de texte, ni déplacer un lien ou une image.
      onDragStart={(event) => event.preventDefault()}
      className={cn(
        "flex overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        canScroll && "pointer-fine:cursor-grab",
        isDragging && "cursor-grabbing! select-none *:cursor-grabbing!",
        className
      )}
    >
      {children}
    </div>
  )
}
