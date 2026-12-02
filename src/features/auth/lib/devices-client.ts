import type { BetterAuthClientPlugin } from "better-auth/client"

/** À garder synchronisé avec le serveur (`sse/src/auth/devices/devices.plugin.ts`). */
const LIST_PATH = "/devices/list"
const REVOKE_PATH = "/devices/revoke"
const REVOKE_OTHERS_PATH = "/devices/revoke-others"

/** Un appareil connecté (une session) : jamais son jeton, ni son adresse IP. */
export interface ConnectedDevice {
  id: string
  kind: "phone" | "tablet" | "computer"
  /** « iPhone », « Chrome · Windows » */
  label: string
  /** Ville approximative à la connexion, si connue. */
  location: string | null
  /** Date ISO 8601 de la dernière activité. */
  lastActiveAt: string
  /** L'appareil d'où l'on regarde. */
  isCurrent: boolean
  /** L'application y est ouverte en ce moment. */
  isOnline: boolean
  /** Appareil de confiance : l'adresse seule y suffit pour revenir. */
  isTrusted: boolean
}

/**
 * Pendant côté client du plugin serveur `devices` : « Mes appareils
 * connectés ». On ne manipule que des identifiants de session ; le serveur
 * vérifie qu'ils appartiennent bien au compte.
 */
export const devicesClient = () =>
  ({
    id: "devices",
    getActions: ($fetch) => ({
      listDevices: () => $fetch<ConnectedDevice[]>(LIST_PATH, { method: "GET" }),
      /** Déconnecte un autre appareil (pour celui-ci : `signOut`) ; s'il était de confiance, il ne l'est plus. */
      revokeDevice: (body: { id: string }) => $fetch<{ ok: true }>(REVOKE_PATH, { method: "POST", body }),
      /** Déconnecte tous les autres appareils ; celui-ci reste connecté. */
      revokeOtherDevices: () => $fetch<{ count: number }>(REVOKE_OTHERS_PATH, { method: "POST" }),
    }),
  }) satisfies BetterAuthClientPlugin
