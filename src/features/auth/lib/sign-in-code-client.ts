import type { BetterAuthClientPlugin } from "better-auth/client"

/** À garder synchronisé avec le serveur (`sse/src/auth/sign-in-code/sign-in-code.plugin.ts`). */
const STATUS_PATH = "/sign-in-code/status"
const VERIFY_PATH = "/sign-in-code/verify"
const RESEND_PATH = "/sign-in-code/resend"

/** Longueur du code (`sign-in-code.constants.ts`). */
export const SIGN_IN_CODE_LENGTH = 6

/**
 * Pourquoi un code est envoyé : un appareil inconnu, une adresse à vérifier
 * (connexion, inscription), ou un mot de passe oublié.
 */
export type SignInCodePurpose = "new-device" | "verify-email" | "sign-up" | "reset-password"

export const SIGN_IN_CODE_PURPOSE_BY_ERROR: Record<string, SignInCodePurpose> = {
  SIGN_IN_CODE_REQUIRED: "new-device",
  EMAIL_NOT_VERIFIED: "verify-email",
}

/**
 * Où en est l'envoi : le code est-il parti (les envois d'emails sont
 * plafonnés, contre les abus), et dans combien de secondes en redemander un.
 */
export interface SignInCodeDelivery {
  isSent: boolean
  resendIn: number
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
      getSignInCodeStatus: () => $fetch<SignInCodeDelivery>(STATUS_PATH, { method: "GET" }),
      verifySignInCode: (body: { code: string }) =>
        $fetch<{ user: { id: string; name: string; email: string } }>(VERIFY_PATH, { method: "POST", body }),
      resendSignInCode: () => $fetch<SignInCodeDelivery>(RESEND_PATH, { method: "POST" }),
    }),
  }) satisfies BetterAuthClientPlugin
