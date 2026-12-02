import type { BetterAuthClientPlugin } from "better-auth/client"

/** À garder synchronisé avec le serveur (`sse/src/auth/email-only.plugin.ts`). */
const SIGN_IN_PATH = "/sign-in/email-only"
const CHANGE_EMAIL_PATH = "/change-email/email-only"
const DELETE_ACCOUNT_PATH = "/delete-account/email-only"

interface AuthResponse {
  user: { id: string; name: string; email: string }
}

/**
 * Confirme une action sensible : le mot de passe du compte. Un compte créé
 * avant les mots de passe en crée d'abord un (`PASSWORD_SETUP_REQUIRED`).
 */
export interface AccountConfirmation {
  password: string
}

/**
 * Pendant côté client du plugin serveur `emailOnly` : connexion par simple
 * adresse email (depuis un appareil de confiance), changement d'adresse et
 * suppression du compte. Une adresse pas encore vérifiée répond
 * `EMAIL_NOT_VERIFIED` : un code vient d'y être envoyé.
 *
 * Après une connexion, la session est relue pour que `useSession` voie
 * l'utilisateur connecté. Ce signal est envoyé ici explicitement : Better
 * Auth ne le déclenche tout seul que pour ses propres routes.
 *
 * Changer d'adresse ou supprimer son compte ferme toutes les sessions : à
 * appeler via `endSessionsThenGo` (`session-signal.ts`), qui recharge la page.
 */
export const emailOnlyClient = () =>
  ({
    id: "email-only",
    getActions: ($fetch, $store) => ({
      signInWithEmail: (body: { email: string }) =>
        $fetch<AuthResponse>(SIGN_IN_PATH, {
          method: "POST",
          body,
          onSuccess: () => $store.notify("$sessionSignal"),
        }),
      /** Nouvelle adresse du compte ; déconnecte de tous les appareils. */
      changeEmail: (body: { newEmail: string } & AccountConfirmation) =>
        $fetch<{ email: string }>(CHANGE_EMAIL_PATH, { method: "POST", body }),
      /** Supprime le compte, après confirmation. */
      deleteAccount: (body: AccountConfirmation) =>
        $fetch<{ success: boolean }>(DELETE_ACCOUNT_PATH, { method: "POST", body }),
    }),
  }) satisfies BetterAuthClientPlugin
