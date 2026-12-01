import { disable as disablePush } from "@/features/push/lib/push-store"
import { authClient } from "@/lib/auth-client"
import { leaveToSignIn } from "./leave-to-sign-in"

/**
 * Déconnexion : cet appareil cesse d'abord de recevoir les notifications du
 * compte (la session est encore là pour l'authentifier), puis Better Auth
 * ferme la session. Une fois fermée, et seulement alors, on repart d'une page
 * de connexion vierge : sur un appareil partagé, le suivant ne voit rien passer.
 */
export async function signOut() {
  await disablePush()
  await authClient.signOut({
    fetchOptions: {
      // La page est rechargée : inutile que Better Auth relise la session en
      // mémoire, ce qui ferait réagir les pages réservées en même temps.
      disableSignal: true,
      onSuccess: () => leaveToSignIn(),
    },
  })
}
