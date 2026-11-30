import type { BetterAuthClientPlugin } from "better-auth/client"

/** À garder synchronisé avec le serveur (`sse/src/auth/qr-login/qr-login.plugin.ts`). */
const START_PATH = "/qr-login/start"
const POLL_PATH = "/qr-login/poll"
const SCAN_PATH = "/qr-login/scan"
const CONFIRM_PATH = "/qr-login/confirm"

/** Une demande de connexion : `code` va dans le QR code, `secret` ne quitte pas l'ordinateur. */
export interface QrLoginTicket {
  code: string
  secret: string
  /** Date ISO 8601. */
  expiresAt: string
}

/** Où en est la demande, vue de l'ordinateur. */
export type QrLoginStatus = "pending" | "scanned" | "denied" | "expired" | "signed-in"

/** Ce que le téléphone voit de l'appareil qui demande à se connecter. */
export interface QrLoginScan {
  /** « Chrome · Windows » */
  device: string
  /** Date ISO 8601 : au-delà, il faut un nouveau code. */
  expiresAt: string
}

/**
 * Pendant côté client du plugin serveur `qrLogin` : se connecter sur un
 * ordinateur avec son téléphone. Une fois la session ouverte, elle est
 * relue pour que `useSession` voie l'utilisateur connecté (Better Auth ne
 * le fait tout seul que pour ses propres routes).
 */
export const qrLoginClient = () =>
  ({
    id: "qr-login",
    getActions: ($fetch, $store) => ({
      /** L'ordinateur demande un code ; `replaces` abandonne le précédent. */
      startQrLogin: (body: { replaces?: string } = {}) =>
        $fetch<QrLoginTicket>(START_PATH, { method: "POST", body }),
      /** L'ordinateur demande où en est sa demande. */
      pollQrLogin: (body: { secret: string }) =>
        $fetch<{ status: QrLoginStatus }>(POLL_PATH, {
          method: "POST",
          body,
          onSuccess: ({ data }) => {
            if ((data as { status?: string } | null)?.status === "signed-in") {
              $store.notify("$sessionSignal")
            }
          },
        }),
      /** Le téléphone ouvre le code. */
      scanQrLogin: (body: { code: string }) => $fetch<QrLoginScan>(SCAN_PATH, { method: "POST", body }),
      /** Le téléphone confirme (« Oui, c'est moi ») ou refuse. */
      confirmQrLogin: (body: { code: string; approve: boolean }) =>
        $fetch<{ ok: true }>(CONFIRM_PATH, { method: "POST", body }),
    }),
  }) satisfies BetterAuthClientPlugin
