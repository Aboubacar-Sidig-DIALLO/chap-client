import { disable as disablePush } from "@/features/push/lib/push-store"
import { authClient } from "@/lib/auth-client"
import { leaveToSignIn } from "./leave-to-sign-in"

interface SignOutOptions {
  /**
   * Garder ce navigateur comme appareil de confiance : l'adresse email y
   * suffira pour revenir. À désactiver sur un appareil partagé ou public.
   */
  keepDevice: boolean
}

/**
 * Ferme la session ; sans `keepDevice`, le serveur oublie aussi ce navigateur
 * pour le compte (ligne retirée de `known_device`) : le mot de passe y sera de
 * nouveau demandé.
 *
 * La page est ensuite rechargée : inutile que Better Auth relise la session en
 * mémoire, ce qui ferait réagir les pages réservées en même temps.
 */
function closeSession(keepDevice: boolean) {
  return keepDevice
    ? authClient.signOut({ fetchOptions: { disableSignal: true } })
    : authClient.signOutAndForgetDevice()
}

/**
 * Déconnexion : cet appareil cesse d'abord de recevoir les notifications du
 * compte (la session est encore là pour l'authentifier), puis la session est
 * fermée. Une fois fermée, et seulement alors, on repart d'une page de
 * connexion vierge : sur un appareil partagé, le suivant ne voit rien passer.
 *
 * En cas d'échec (réseau), on reste connecté : jamais de déconnexion qui
 * garderait l'appareil de confiance contre l'avis de l'utilisateur.
 */
export async function signOut({ keepDevice }: SignOutOptions) {
  await disablePush()
  const { error } = await closeSession(keepDevice)
  if (!error) leaveToSignIn()
}
