/**
 * Connexion d'un ordinateur par QR code. Délais à garder synchronisés avec le
 * serveur (`sse/src/auth/qr-login/qr-login.constants.ts`).
 */

/** Un QR code vaut 30 secondes. */
export const QR_LOGIN_TTL_MS = 30_000

/** L'ordinateur demande où en est sa demande à ce rythme (le serveur en accepte 60 par minute). */
export const QR_LOGIN_POLL_MS = 1500

/** Un nouveau code est demandé un peu avant l'expiration du précédent : le QR code ne « meurt » jamais à l'écran. */
export const QR_LOGIN_RENEW_BEFORE_MS = 3000

/** Forme d'un code (base64url, 43 caractères). */
export const QR_LOGIN_CODE_PATTERN = /^[A-Za-z0-9_-]{43}$/
