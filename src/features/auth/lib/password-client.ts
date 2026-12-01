import type { BetterAuthClientPlugin } from "better-auth/client"

/** À garder synchronisé avec le serveur (`chap-api/src/auth/passwords.plugin.ts`). */
const STATUS_PATH = "/password/status"
const SET_PATH = "/password/set"

/**
 * Pendant côté client du plugin serveur `passwords`. Le changement d'un mot
 * de passe existant passe par `authClient.changePassword` (Better Auth).
 */
export const passwordClient = () =>
  ({
    id: "passwords",
    getActions: ($fetch) => ({
      /** Le compte a-t-il un mot de passe ? */
      getPasswordStatus: () => $fetch<{ hasPassword: boolean }>(STATUS_PATH, { method: "GET" }),
      /** Premier mot de passe d'un compte créé sans. */
      setAccountPassword: (body: { newPassword: string }) =>
        $fetch<{ ok: true }>(SET_PATH, { method: "POST", body }),
    }),
  }) satisfies BetterAuthClientPlugin
