import { voiceDrafts } from "@/features/chat/lib/voice-drafts"
import { authHref, ROUTES } from "./routes"

/**
 * Quitte vers la page de connexion par un vrai rechargement, jamais par une
 * navigation de l'application : celle-ci garde en mémoire les pages déjà
 * visitées et leur état (`cacheComponents`). Sans cela, on retrouverait le
 * formulaire de connexion tel qu'on l'avait laissé (email saisi, « Connexion… »
 * qui tourne), et les conversations du compte qui vient de partir resteraient
 * en mémoire : sur un appareil partagé, le suivant ne doit rien en voir.
 *
 * Pour la même raison, les vocaux non envoyés, gardés sur cet appareil, sont
 * d'abord effacés.
 *
 * `next` : la page où revenir une fois reconnecté.
 */
export function leaveToSignIn(next?: string | null) {
  void voiceDrafts.clearAll().finally(() => window.location.replace(authHref(ROUTES.signIn, { next })))
}
