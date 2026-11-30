import { devicesClient } from "@/features/auth/lib/devices-client"
import { emailOnlyClient } from "@/features/auth/lib/email-only-client"
import { qrLoginClient } from "@/features/auth/lib/qr-login-client"
import { passkeyClient } from "@better-auth/passkey/client"
import { adminClient, inferAdditionalFields } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"
import { API_URL } from "./config"

/**
 * Client Better Auth : appelle les routes `/api/auth/*` de l'API NestJS.
 * Le cookie de session (httpOnly) est envoyé et reçu automatiquement.
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    emailOnlyClient(),
    // Connexion d'un ordinateur par QR code, confirmée sur le téléphone.
    qrLoginClient(),
    // Clés d'accès : empreinte ou visage, sans email ni mot de passe.
    passkeyClient(),
    // Mes appareils connectés : la liste de ses sessions, et « Déconnecter ».
    devicesClient(),
    adminClient(),
    // Préférences du compte, renvoyées avec la session. À garder synchronisé
    // avec le serveur (`sse/src/auth/auth.ts`, `user.additionalFields`).
    inferAdditionalFields({
      user: {
        reviewBeforeSend: { type: "boolean", required: false, defaultValue: false, input: true },
      },
    }),
  ],
})
