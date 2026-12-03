import { prepareSquarePhoto } from "@/lib/square-photo"
import { GROUP_PHOTO_SIZE } from "./config"

export { PhotoError } from "@/lib/square-photo"

/**
 * Prépare la photo d'un groupe avant l'envoi : carrée (elle s'affiche dans
 * une tuile carrée), réduite à `GROUP_PHOTO_SIZE` px, en JPEG sans métadonnées.
 */
export function prepareGroupPhoto(file: File): Promise<Blob> {
  return prepareSquarePhoto(file, GROUP_PHOTO_SIZE)
}
