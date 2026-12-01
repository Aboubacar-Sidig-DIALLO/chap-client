import type { BetterAuthClientPlugin } from "better-auth/client"

/** À garder synchronisé avec le serveur (`chap-api/src/auth/known-devices/known-devices.plugin.ts`). */
const STATUS_PATH = "/known-device/status"
const FORGET_PATH = "/known-device/forget"

/**
 * Pendant côté client du plugin serveur `knownDevices` : les appareils de
 * confiance. Le jeton de l'appareil reste dans un cookie httpOnly : le client
 * ne fait que demander si ce navigateur est reconnu, ou le faire oublier.
 */
export const knownDeviceClient = () =>
  ({
    id: "known-devices",
    getActions: ($fetch, $store) => ({
      /** Ce navigateur est-il un appareil de confiance (pour au moins un compte) ? */
      getKnownDeviceStatus: () => $fetch<{ isKnown: boolean }>(STATUS_PATH, { method: "GET" }),
      /** Se déconnecter en oubliant ce navigateur (appareil partagé ou public). */
      signOutAndForgetDevice: () =>
        $fetch<{ ok: true }>(FORGET_PATH, {
          method: "POST",
          onSuccess: () => $store.notify("$sessionSignal"),
        }),
    }),
  }) satisfies BetterAuthClientPlugin
