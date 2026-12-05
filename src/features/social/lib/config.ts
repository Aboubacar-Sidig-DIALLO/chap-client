/** Limites — à garder synchronisées avec le serveur (`sse/src/social/social.constants.ts`). */
export const SEARCH_MIN_LENGTH = 2
export const SEARCH_MAX_LENGTH = 50
export const GROUP_NAME_MAX_LENGTH = 40
/** Créateur compris. */
export const GROUP_MAX_MEMBERS = 50
/** Côté de la photo de groupe envoyée (px) : nette sur écran dense, légère à charger. */
export const GROUP_PHOTO_SIZE = 512

/**
 * Présentation d'un groupe, choisie à sa création : quelques mots, et/ou un
 * court vocal — à garder synchronisés avec le serveur.
 */
export const GROUP_DESCRIPTION_MAX_LENGTH = 300
export const GROUP_VOICE_DESCRIPTION_MAX_MS = 60 * 1000

/** Mot joint à une demande d'ami : une ligne, ou un vocal de trente secondes. */
export const FRIEND_NOTE_MAX_LENGTH = 200
export const FRIEND_NOTE_VOICE_MAX_MS = 30 * 1000

/** Attente après la dernière frappe avant de lancer la recherche. */
export const SEARCH_DEBOUNCE_MS = 300

/** Le sujet d'un appel prévu, et ses détails — à garder synchronisés avec le serveur. */
export const CALL_TITLE_MAX_LENGTH = 60
export const CALL_DESCRIPTION_MAX_LENGTH = 280
/** Ses détails de vive voix : une minute au plus, comme une présentation de groupe (même règle au serveur). */
export const CALL_VOICE_MAX_MS = GROUP_VOICE_DESCRIPTION_MAX_MS
