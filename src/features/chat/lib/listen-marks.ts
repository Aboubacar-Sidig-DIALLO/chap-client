import type { ChatUser, ListenProgress } from "../types"

/**
 * Où chacun en est sur l'onde d'un vocal envoyé (petit groupe, voir
 * `MAX_GROUP_LISTENER_AVATARS_DISPLAY`) : un repère par membre qui l'a lancé,
 * posé là où il s'est arrêté. Les repères se rangent en piles d'avatars qui ne
 * se chevauchent jamais : la mise en page se calcule en pixels, sur la largeur
 * réelle de l'onde.
 */

/** Avatars visibles par pile ; au-delà, « +N ». */
export const MAX_STACK_AVATARS = 2

/**
 * Mesures d'une pile, en pixels : elles doivent suivre celles de
 * `ListenerMarks` (avatar `size-4.5`, chevauchement `-space-x-1.5`…).
 */
export const STACK_METRICS = {
  avatar: 18,
  /** Décalage d'un avatar au suivant, dans une pile. */
  avatarStep: 12,
  /** Le « +N ». */
  count: 20,
  /** La coche de « tout écouté ». */
  check: 13,
  /** Espace minimal entre deux piles. */
  gap: 4,
} as const

/** Où en est un membre : tout écouté, en train d'écouter, ou arrêté en route. */
export type ListenMarkState = "done" | "live" | "stopped"

export interface ListenMark {
  user: ChatUser
  /** Position atteinte, de 0 à 1 (la plus avancée : elle ne recule jamais). */
  ratio: number
  state: ListenMarkState
}

/** Une pile d'avatars, prête à être posée sous l'onde. */
export interface ListenStack {
  key: string
  /** Où pointe l'épingle (part de la durée) : la position moyenne de la pile. */
  ratio: number
  /** Bord gauche de la pile (px) : au plus près de son épingle, sans chevaucher ses voisines. */
  left: number
  width: number
  /** En écoute d'abord, puis du plus avancé au moins avancé. */
  marks: ListenMark[]
  /** Tous ont écouté jusqu'au bout. */
  isDone: boolean
  /** Quelqu'un l'écoute en ce moment. */
  isLive: boolean
}

const STATE_ORDER: Record<ListenMarkState, number> = { live: 0, done: 1, stopped: 2 }

/** Le repère de chaque membre qui a lancé le vocal (l'auteur n'en a pas). */
export function toListenMarks(
  progress: ListenProgress[],
  listenedBy: ChatUser[],
  liveListeners: ChatUser[]
): ListenMark[] {
  const marks = new Map<string, ListenMark>()
  for (const { user, percent } of progress) {
    marks.set(user.id, { user, ratio: Math.min(Math.max(percent, 0), 100) / 100, state: "stopped" })
  }
  for (const user of listenedBy) marks.set(user.id, { user, ratio: 1, state: "done" })
  // Celui qui écoute en ce moment : son repère avance avec lui (même s'il réécoute).
  for (const user of liveListeners) {
    marks.set(user.id, { user, ratio: marks.get(user.id)?.ratio ?? 0, state: "live" })
  }
  return [...marks.values()]
}

/** Largeur d'une pile de `count` avatars (px). */
export function stackWidth(count: number, isDone: boolean) {
  const shown = Math.min(count, MAX_STACK_AVATARS)
  return (
    STACK_METRICS.avatar +
    (shown - 1) * STACK_METRICS.avatarStep +
    (count > shown ? STACK_METRICS.count : 0) +
    (isDone ? STACK_METRICS.check : 0)
  )
}

interface Draft {
  marks: ListenMark[]
  isDone: boolean
  /** Centre souhaité (px) : sous l'épingle. */
  center: number
  width: number
}

function draft(marks: ListenMark[], isDone: boolean, widthPx: number): Draft {
  const ratio = isDone ? 1 : marks.reduce((sum, mark) => sum + mark.ratio, 0) / marks.length
  return { marks, isDone, center: ratio * widthPx, width: stackWidth(marks.length, isDone) }
}

/** Les piles côte à côte, gap compris, tiennent-elles dans la largeur ? */
function fits(drafts: Draft[], widthPx: number) {
  const total = drafts.reduce((sum, item) => sum + item.width, 0)
  return total + STACK_METRICS.gap * Math.max(drafts.length - 1, 0) <= widthPx
}

/** Écart toléré (px) entre une pile et son épingle, au-delà de ce qu'imposent les bords. */
const MAX_PIN_SHIFT_PX = 14

/** Où se pose chaque pile au plus près de son épingle : la position voulue, ramenée dans les bornes. */
function idealLeft(item: Draft, widthPx: number) {
  return Math.min(Math.max(item.center - item.width / 2, 0), widthPx - item.width)
}

/** Bord gauche de chaque pile : au plus près de son épingle, dans les bornes, sans chevauchement. */
function place(drafts: Draft[], widthPx: number) {
  const lefts = drafts.map((item) => idealLeft(item, widthPx))
  for (let index = 1; index < drafts.length; index++) {
    lefts[index] = Math.max(lefts[index], lefts[index - 1] + drafts[index - 1].width + STACK_METRICS.gap)
  }
  for (let index = drafts.length - 1; index >= 0; index--) {
    const limit = index === drafts.length - 1 ? widthPx : lefts[index + 1] - STACK_METRICS.gap
    lefts[index] = Math.max(Math.min(lefts[index], limit - drafts[index].width), 0)
  }
  return lefts
}

/** La pile (hors « tout écouté ») la plus éloignée de son épingle, si elle l'est trop ; et de quel côté. */
function findPushed(drafts: Draft[], lefts: number[], widthPx: number) {
  let worst: { index: number; direction: "left" | "right"; shift: number } | null = null
  drafts.forEach((item, index) => {
    if (item.isDone) return
    const shift = lefts[index] - idealLeft(item, widthPx)
    if (Math.abs(shift) > MAX_PIN_SHIFT_PX && Math.abs(shift) > (worst?.shift ?? 0)) {
      worst = { index, direction: shift > 0 ? "right" : "left", shift: Math.abs(shift) }
    }
  })
  return worst as { index: number; direction: "left" | "right" } | null
}

/**
 * Range les repères en piles sur une onde de `widthPx` pixels :
 * 1. deux piles qui se toucheraient fusionnent ;
 * 2. si elles ne tiennent toujours pas toutes, les deux plus proches fusionnent ;
 * 3. chaque pile se pose sous son épingle, poussée au besoin par ses voisines ;
 *    trop éloignée de son épingle, elle fusionne avec celle qui la pousse
 *    (l'épingle, elle, reste toujours à l'endroit exact).
 * « Tout écouté » forme sa propre pile, au bout : il ne se confond pas avec
 * « presque » — sauf si un seul décrochage, tout près de la fin, n'a pas la
 * place d'être posé à côté : ils partagent alors la pile de fin d'onde.
 */
export function layoutListenStacks(marks: ListenMark[], widthPx: number): ListenStack[] {
  if (widthPx <= 0 || marks.length === 0) return []

  const done = marks.filter((mark) => mark.state === "done")
  let doneDraft = done.length > 0 ? draft(done, true, widthPx) : null
  let groups = marks
    .filter((mark) => mark.state !== "done")
    .sort((a, b) => a.ratio - b.ratio)
    .map((mark) => [mark])

  const drafts = () => [
    ...groups.map((group) => draft(group, false, widthPx)),
    ...(doneDraft ? [doneDraft] : []),
  ]
  const mergeAt = (index: number) => {
    groups = [...groups.slice(0, index), [...groups[index], ...groups[index + 1]], ...groups.slice(index + 2)]
  }

  // 1. Les voisines qui se toucheraient fusionnent (de gauche à droite, jusqu'à stabilité).
  for (let index = 0; index < groups.length - 1; ) {
    const [a, b] = [draft(groups[index], false, widthPx), draft(groups[index + 1], false, widthPx)]
    if (b.center - a.center < (a.width + b.width) / 2 + STACK_METRICS.gap) mergeAt(index)
    else index++
  }

  // 2. Trop de piles pour la largeur : les deux plus proches fusionnent.
  while (groups.length > 1 && !fits(drafts(), widthPx)) {
    const centers = groups.map((group) => draft(group, false, widthPx).center)
    let closest = 0
    for (let index = 1; index < centers.length - 1; index++) {
      if (centers[index + 1] - centers[index] < centers[closest + 1] - centers[closest]) closest = index
    }
    mergeAt(closest)
  }

  // 3. Chaque pile sous son épingle ; une pile trop éloignée de la sienne par
  // ses voisines (le lien à l'onde se perdrait) fusionne avec celle qui la pousse.
  let placed = drafts()
  let lefts = place(placed, widthPx)
  for (let pushed = findPushed(placed, lefts, widthPx); pushed; pushed = findPushed(placed, lefts, widthPx)) {
    const { index, direction } = pushed
    if (direction === "right" && index > 0) {
      mergeAt(index - 1)
    } else if (index < groups.length - 1) {
      mergeAt(index)
    } else if (index > 0) {
      // Poussée par « tout écouté », qui ne bouge pas du bout : elle rejoint sa voisine de gauche.
      mergeAt(index - 1)
    } else if (doneDraft) {
      // Seule pile restante, repoussée par « tout écouté » : une pile commune de fin d'onde,
      // plutôt qu'un avatar loin de son endroit (le détail dit l'état exact de chacun).
      groups = [[...groups[0], ...doneDraft.marks]]
      doneDraft = null
    } else {
      break
    }
    placed = drafts()
    lefts = place(placed, widthPx)
  }

  return placed.map((item, index) => {
    const sorted = [...item.marks].sort(
      (a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || b.ratio - a.ratio
    )
    return {
      // Stable tant que la pile garde le même membre en tête : elle glisse au lieu de réapparaître.
      key: item.isDone ? "done" : sorted[0].user.id,
      ratio: item.center / widthPx,
      left: lefts[index],
      width: item.width,
      marks: sorted,
      isDone: item.isDone,
      isLive: item.marks.some((mark) => mark.state === "live"),
    }
  })
}
