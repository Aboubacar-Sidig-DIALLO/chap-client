import { apiFetch, apiUrl } from "@/lib/api"
import { authClient } from "@/lib/auth-client"
import { PhotoError, prepareSquarePhoto } from "@/lib/square-photo"

/**
 * Côté de la photo de profil envoyée (px) : nette sur écran dense, légère à
 * charger. Le serveur refuse au-delà de 2 Mo (`sse/src/profile/profile.constants.ts`) :
 * une fois réduite, elle en pèse une fraction.
 */
const PROFILE_PHOTO_SIZE = 512

interface ProfilePhotoResponse {
  image: string | null
}

/**
 * La session porte la photo (`user.image`) : la relire met à jour, d'un
 * coup, tous les avatars de l'utilisateur sur cet appareil.
 */
function refreshSession() {
  authClient.$store.notify("$sessionSignal")
}

/**
 * Charge une image à l'avance : quand la session l'affichera, elle sera déjà
 * là, sans passer un instant par les initiales.
 */
async function preload(src: string) {
  const image = new Image()
  image.src = src
  await image.decode().catch(() => undefined)
}

/**
 * Recadre, réduit et envoie une nouvelle photo de profil ; renvoie son
 * adresse. Amis et membres de ses groupes la voient aussitôt (le serveur les
 * prévient). Lève une `PhotoError` (image illisible) ou une `ApiError`.
 */
export async function uploadProfilePhoto(file: File): Promise<string> {
  const photo = await prepareSquarePhoto(file, PROFILE_PHOTO_SIZE)
  const form = new FormData()
  form.append("photo", photo, "photo.jpg")
  const { image } = await apiFetch<ProfilePhotoResponse>("/profile/photo", { method: "PUT", body: form })
  if (!image) throw new PhotoError("La photo n'a pas pu être enregistrée.")
  await preload(apiUrl(image))
  refreshSession()
  return image
}

/** Retire la photo de profil : les initiales reprennent sa place. */
export async function removeProfilePhoto(): Promise<void> {
  await apiFetch<ProfilePhotoResponse>("/profile/photo", { method: "DELETE" })
  refreshSession()
}
