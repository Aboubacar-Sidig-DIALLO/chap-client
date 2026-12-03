import { useSyncExternalStore } from "react"
import { activeCall, type ActiveCallState } from "../lib/active-call"

const SERVER_STATE: ActiveCallState = { call: null, openPages: new Map(), ended: null }

/** L'appel en cours dans l'application, où qu'on soit (et si sa page est ouverte). */
export function useActiveCall() {
  return useSyncExternalStore(activeCall.subscribe, activeCall.getSnapshot, () => SERVER_STATE)
}

/** Êtes-vous en appel, dans n'importe quelle conversation ? (Talkie et écoute ensemble s'effacent.) */
export function useIsInAnyCall() {
  return useActiveCall().call !== null
}
