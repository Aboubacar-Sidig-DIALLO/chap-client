"use client"

import { authClient } from "@/lib/auth-client"

/**
 * Préférence « Toujours réécouter avant d'envoyer » : en mains libres,
 * toucher l'orbe mène à la réécoute au lieu d'envoyer. Lue dans la session
 * (aucune requête en plus) : la changer depuis le profil s'applique aussitôt,
 * partout. Désactivée par défaut, pour ceux qui préfèrent aller vite.
 */
export function useReviewBeforeSend() {
  const { data: session } = authClient.useSession()
  return session?.user.reviewBeforeSend === true
}
