/** Espace Socket.io des invités d'un appel entre amis (comptes connectés). */
export const CALL_INVITEES_NAMESPACE = "/call-invitees"

/** Refus de connexion : invitation expirée ou appel terminé. */
export const CALL_ENDED_ERROR = "CALL_ENDED"

/**
 * Amis invités au plus dans un appel élargi / adhoc (hors l’hôte).
 * À garder synchronisé avec le serveur (`MAX_CALL_INVITEES`).
 */
export const MAX_CALL_INVITEES = 6
