import type { MessageActionAck } from "./socket"

/** Délai au-delà duquel une demande sans accusé de réception est considérée en échec. */
export const ACK_TIMEOUT_MS = 5000

/** Demande restée sans réponse du serveur. */
export const ACTION_FAILED = "La connexion a échoué. Réessayez."

/**
 * Accusé d'une action, transformé en erreur à afficher (`null` : réussie).
 * Le changement lui-même arrive par diffusion.
 */
export function settle(resolve: (error: string | null) => void) {
  return (timeout: Error | null, response: MessageActionAck) =>
    resolve(timeout ? ACTION_FAILED : response.ok ? null : response.error)
}
