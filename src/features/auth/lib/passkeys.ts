import type { AuthError } from "./errors"

/**
 * Clés d'accès (passkeys) : se connecter avec son empreinte, son visage ou le
 * code de son appareil. Petits utilitaires partagés par la connexion, le
 * profil et l'invitation de l'accueil.
 */

/** Le navigateur sait créer et présenter des clés d'accès (WebAuthn). */
export function isPasskeySupported() {
  return typeof window !== "undefined" && typeof window.PublicKeyCredential === "function"
}

/**
 * L'utilisateur a fermé la fenêtre du système (ou rien n'a été choisi) :
 * ce n'est pas une erreur à afficher.
 */
export function isPasskeyCancellation(error: AuthError | null | undefined) {
  return error?.code === "AUTH_CANCELLED" || error?.code === "REGISTRATION_CANCELLED"
}

const BROWSERS: [RegExp, string][] = [
  [/Edg\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/Firefox\//, "Firefox"],
  [/Chrome\//, "Chrome"],
  [/Safari\//, "Safari"],
]

const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "Mac"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
]

/**
 * Le nom donné à une nouvelle clé, pour la reconnaître ensuite dans le
 * profil : l'appareil où elle a été créée (« Chrome · Mac », « iPhone »).
 */
export function currentDeviceName() {
  const agent = typeof navigator === "undefined" ? "" : navigator.userAgent
  const system = SYSTEMS.find(([pattern]) => pattern.test(agent))?.[1]
  // Sur téléphone, le nom de l'appareil parle davantage que celui du navigateur.
  if (system === "iPhone" || system === "iPad" || system === "Android") return system
  const browser = BROWSERS.find(([pattern]) => pattern.test(agent))?.[1]
  return [browser, system].filter(Boolean).join(" · ") || "Cet appareil"
}
