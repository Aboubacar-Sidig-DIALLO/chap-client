import type { BetterAuthClientPlugin } from "better-auth/client"

/** À garder synchronisé avec le serveur (`sse/src/auth/sign-in-code/sign-in-code.plugin.ts`). */
const VERIFY_PATH = "/sign-in-code/verify"
const RESEND_PATH = "/sign-in-code/resend"

/** Longueur du code et délai avant d'en redemander un (`sign-in-code.constants.ts`). */
export const SIGN_IN_CODE_LENGTH = 6
export const SIGN_IN_CODE_RESEND_SECONDS = 30

/**
 * Pourquoi le serveur demande un code (code d'erreur de la connexion ou de
 * l'inscription) : un appareil inconnu, ou une adresse à vérifier.
 */
export type SignInCodePurpose = "new-device" | "verify-email" | "sign-up"

export const SIGN_IN_CODE_PURPOSE_BY_ERROR: Record<string, SignInCodePurpose> = {
  SIGN_IN_CODE_REQUIRED: "new-device",
  EMAIL_NOT_VERIFIED: "verify-email",
}

/**
 * Pendant côté client du plugin serveur `signInCode` : le code reçu par
 * email, qui ouvre la session de ce navigateur. La demande en cours est
 * portée par un cookie httpOnly : le client n'envoie que le code.
 *
 * La session n'est pas relue ici : l'étape du code laisse d'abord voir
 * « Vérifié », puis la relit (`refreshSession`).
 */
export const signInCodeClient = () =>
  ({
    id: "sign-in-code",
    getActions: ($fetch) => ({
      verifySignInCode: (body: { code: string }) =>
        $fetch<{ user: { id: string; name: string; email: string } }>(VERIFY_PATH, { method: "POST", body }),
      resendSignInCode: () => $fetch<{ ok: true }>(RESEND_PATH, { method: "POST" }),
    }),
  }) satisfies BetterAuthClientPlugin
