/**
 * Écouter ensemble — le délai avant le premier son (`LEAD_MS`) est fixé par
 * le serveur (`sse/src/talkie/together/together.constants.ts`).
 */

/** Mesures de l'écart d'horloge avec le serveur : on garde la plus fiable (l'aller-retour le plus court). */
export const CLOCK_SAMPLES = 5
/** Délai de réponse du serveur à une mesure, ou à un lancement. */
export const SERVER_TIMEOUT_MS = 4000

/** Écart toléré avec la position attendue : imperceptible d'un appareil à l'autre. */
export const DRIFT_TOLERANCE_MS = 80
/** Au-delà, on saute directement au bon endroit ; en deçà, on rattrape en douceur. */
export const DRIFT_SEEK_MS = 400
/** Accélération (ou ralenti) passagère pour rattraper l'écart, inaudible sur une voix. */
export const DRIFT_RATE_NUDGE = 0.05
/** Fréquence des vérifications de l'écart. */
export const DRIFT_CHECK_MS = 1000

/** Pas des flèches du clavier sur l'onde (revenir en arrière, avancer). */
export const SCRUB_KEY_STEP_MS = 5000
/** Flèches au clavier : le déplacement part une fois les appuis finis (un seul saut pour tous). */
export const SCRUB_COMMIT_DELAY_MS = 350
/** Déplacement envoyé mais pas encore confirmé : au-delà, on revient à la vraie position. */
export const SCRUB_PENDING_MS = 1500

/** Part du vocal à avoir entendue ensemble pour qu'il compte comme « écouté ». */
export const HEARD_RATIO = 0.8

/** Durée de l'envol d'une réaction à l'écran. */
export const REACTION_FLIGHT_MS = 2600
/** Réactions affichées en même temps, au plus : au-delà, les plus anciennes s'effacent. */
export const MAX_FLYING_REACTIONS = 24

/** Le temps de lire un mot bref (lancement refusé, écoute arrêtée). */
export const NOTICE_MS = 3500
