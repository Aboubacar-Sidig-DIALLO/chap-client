import type { CallSession } from "./call-session"
import type { CallSocket } from "./call-socket"

/** Durée pendant laquelle la fin d'un appel, survenue hors de sa page, reste affichée. */
const ENDED_NOTICE_MS = 3000

/**
 * L'appel en cours, où que l'on soit dans l'application : naviguer ne le
 * coupe pas. Sa page (la conversation) peut se fermer ; la session et sa
 * connexion restent vivantes jusqu'à ce qu'on raccroche.
 */
export interface ActiveCall {
  session: CallSession
  /** La connexion qui porte l'appel (celle de la page où il a commencé). */
  socket: CallSocket
  /** La conversation de l'appel (`conversationKey`), ou l'appel d'un invité. */
  key: string
  title: string
  isDirect: boolean
  currentUserId: string
  /** La page de l'appel, où revenir. */
  href: string
  /** Scène plein écran ; sinon, mini-direct flottant. */
  isExpanded: boolean
}

/** Un appel vient de se terminer alors que sa page était fermée : on le dit, brièvement. */
export interface EndedCall {
  title: string
  isDirect: boolean
  /** Ce qui s'est passé (connexion perdue…), ou `null` : fin normale. */
  error: string | null
}

export interface ActiveCallState {
  call: ActiveCall | null
  /** Pages de conversation ouvertes en ce moment (leur appel s'y affiche), et combien de fois. */
  openPages: ReadonlyMap<string, number>
  ended: EndedCall | null
}

/** La page de l'appel actif est-elle ouverte ? Sinon, le mini-appel global le montre. */
export function isCallPageOpen({ call, openPages }: ActiveCallState) {
  return call !== null && (openPages.get(call.key) ?? 0) > 0
}

let state: ActiveCallState = { call: null, openPages: new Map(), ended: null }
const listeners = new Set<() => void>()
/** Connexions dont la page s'est fermée pendant l'appel : à fermer quand il finit. */
const orphanedSockets = new WeakSet<CallSocket>()
let stopWatching: (() => void) | null = null
let endedTimer: ReturnType<typeof setTimeout> | undefined

function update(patch: Partial<ActiveCallState>) {
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

/** Modifie l'appel actif, s'il s'agit bien de celui de `session`. */
function patchCall(session: CallSession, patch: Partial<ActiveCall>) {
  if (state.call?.session === session) update({ call: { ...state.call, ...patch } })
}

/**
 * L'appel actif de l'application (un seul à la fois), indépendant des pages :
 * lu par React avec `useSyncExternalStore`.
 */
export const activeCall = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  getSnapshot: () => state,

  /**
   * On vient d'entrer dans l'appel : il devient l'appel actif. Un seul à la
   * fois : celui d'avant prend fin (on raccroche pour répondre).
   */
  start(call: Omit<ActiveCall, "isExpanded">, isExpanded: boolean) {
    const previous = state.call
    if (previous?.session === call.session) return
    previous?.session.leave()

    clearTimeout(endedTimer)
    update({ call: { ...call, isExpanded }, ended: null })
    stopWatching = call.session.subscribe(() => {
      if (call.session.getSnapshot().status === "idle") finish(call.session)
    })
  },

  /** Cette session est-elle l'appel actif ? Sa page ne doit alors pas la fermer. */
  holds: (session: CallSession) => state.call?.session === session,

  /** Le nom de la conversation est connu (ou a changé) : le mini-appel global le reprend. */
  rename(session: CallSession, title: string) {
    if (state.call?.title !== title) patchCall(session, { title })
  },

  setExpanded(isExpanded: boolean) {
    if (state.call && state.call.isExpanded !== isExpanded) patchCall(state.call.session, { isExpanded })
  },

  /**
   * La page d'une conversation se ferme : si sa connexion porte l'appel actif,
   * elle reste ouverte (renvoie `true`) et sera fermée à la fin de l'appel.
   */
  retainSocket(socket: CallSocket) {
    if (state.call?.socket !== socket) return false
    orphanedSockets.add(socket)
    return true
  },

  /** La page de la conversation `key` est ouverte ; renvoie de quoi le défaire. */
  openPage(key: string) {
    const count = (delta: number) => {
      const openPages = new Map(state.openPages)
      const next = (openPages.get(key) ?? 0) + delta
      if (next > 0) openPages.set(key, next)
      else openPages.delete(key)
      update({ openPages })
    }
    count(1)
    return () => count(-1)
  },
}

/** L'appel actif est terminé : on libère ce qu'aucune page ne libérera plus. */
function finish(session: CallSession) {
  const call = state.call
  if (call?.session !== session) return
  stopWatching?.()
  stopWatching = null

  // La page qui a lancé l'appel est fermée (ou rouverte avec une autre connexion) :
  // plus personne ne se sert de cette session ni de sa connexion.
  const isPageOpen = isCallPageOpen(state)
  const isOrphaned = orphanedSockets.has(call.socket)
  if (!isPageOpen || isOrphaned) call.session.dispose()
  if (isOrphaned) call.socket.disconnect()

  // Page fermée : rien d'autre ne dirait que l'appel est fini.
  const ended = isPageOpen
    ? null
    : { title: call.title, isDirect: call.isDirect, error: call.session.getSnapshot().error }
  update({ call: null, ended })
  if (ended) endedTimer = setTimeout(() => update({ ended: null }), ENDED_NOTICE_MS)
}
