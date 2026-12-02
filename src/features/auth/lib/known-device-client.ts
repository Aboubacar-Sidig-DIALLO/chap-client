import type { BetterAuthClientPlugin } from "better-auth/client"

/** À garder synchronisé avec le serveur (`sse/src/auth/known-devices/known-devices.plugin.ts`). */
const STATUS_PATH = "/known-device/status"
const LIST_PATH = "/known-device/list"
const FORGET_ONE_PATH = "/known-device/forget-one"
const SIGN_OUT_AND_FORGET_PATH = "/known-device/forget"
const CLEAR_PATH = "/known-device/clear"

/**
 * En-tête qui demande « Se souvenir de cet appareil » à la connexion par mot
 * de passe (`sse/src/auth/known-devices/known-devices.constants.ts`).
 */
export const TRUST_DEVICE_HEADERS = { "x-trust-device": "1" } as const

/** Un appareil de confiance (`sse/src/auth/known-devices/known-device-view.ts`). */
export interface TrustedDevice {
  id: string
  kind: "phone" | "tablet" | "computer"
  /** « iPhone », « Chrome · Windows » */
  label: string
  /** Ville lors de la mise en confiance, si connue. */
  location: string | null
  /** Dates ISO 8601 : mise en confiance, dernier usage, fin de la confiance. */
  trustedAt: string
  lastUsedAt: string
  expiresAt: string
  /** Le navigateur d'où l'on regarde. */
  isCurrent: boolean
}

export interface KnownDeviceStatus {
  /** De confiance pour au moins un compte (sans dire lequel) : l'email seul est proposé. */
  isKnown: boolean
  /** De confiance pour le compte connecté. */
  isTrusted: boolean
}

/**
 * Pendant côté client du plugin serveur `knownDevices` : les appareils de
 * confiance. Le jeton de l'appareil reste dans un cookie httpOnly : le client
 * demande seulement si ce navigateur est reconnu, liste les appareils du
 * compte, ou en fait oublier.
 */
export const knownDeviceClient = () =>
  ({
    id: "known-devices",
    getActions: ($fetch) => ({
      getKnownDeviceStatus: () => $fetch<KnownDeviceStatus>(STATUS_PATH, { method: "GET" }),
      listTrustedDevices: () => $fetch<TrustedDevice[]>(LIST_PATH, { method: "GET" }),
      /** Oublie un appareil de confiance du compte ; la session reste ouverte. */
      forgetTrustedDevice: (body: { id: string }) =>
        $fetch<{ ok: true }>(FORGET_ONE_PATH, { method: "POST", body }),
      /**
       * Se déconnecter en oubliant ce navigateur. Pas de relecture de la
       * session : l'appelant recharge la page (`signOut`, `sign-out.ts`).
       */
      signOutAndForgetDevice: () => $fetch<{ ok: true }>(SIGN_OUT_AND_FORGET_PATH, { method: "POST" }),
      /** « Ce n'est pas mon appareil », depuis la page de connexion : sans session. */
      clearKnownDevice: () => $fetch<{ ok: true }>(CLEAR_PATH, { method: "POST" }),
    }),
  }) satisfies BetterAuthClientPlugin
