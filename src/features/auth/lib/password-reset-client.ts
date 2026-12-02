import type { BetterAuthClientPlugin } from "better-auth/client"

/** À garder synchronisé avec le serveur (`sse/src/auth/password-reset/password-reset.plugin.ts`). */
const REQUEST_PATH = "/password-reset/request"
const VERIFY_PATH = "/password-reset/verify"
const COMPLETE_PATH = "/password-reset/complete"

/**
 * Pendant côté client du plugin serveur `passwordReset` : « Mot de passe
 * oublié ? ». L'adresse, puis le code reçu par email, puis le nouveau mot de
 * passe, qui ouvre la session. La demande en cours est portée par un cookie
 * httpOnly ; l'état de l'envoi et le renvoi du code sont ceux de la
 * connexion (`getSignInCodeStatus`, `resendSignInCode`).
 *
 * Le serveur répond de la même façon que l'adresse ait un compte ou non.
 */
export const passwordResetClient = () =>
  ({
    id: "password-reset",
    getActions: ($fetch) => ({
      requestPasswordResetCode: (body: { email: string }) =>
        $fetch<{ ok: true }>(REQUEST_PATH, { method: "POST", body }),
      verifyPasswordResetCode: (body: { code: string }) =>
        $fetch<{ ok: true }>(VERIFY_PATH, { method: "POST", body }),
      completePasswordReset: (body: { newPassword: string }) =>
        $fetch<{ user: { id: string; name: string; email: string } }>(COMPLETE_PATH, { method: "POST", body }),
    }),
  }) satisfies BetterAuthClientPlugin
