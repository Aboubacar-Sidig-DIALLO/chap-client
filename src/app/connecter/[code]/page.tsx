import { Suspense } from "react"
import type { Metadata } from "next"
import { PageLoading } from "@/components/page-loading"
import { DeviceLoginPage } from "@/features/auth/components/device-login-page"

export const metadata: Metadata = {
  title: "Connecter un ordinateur",
  // Un code de connexion est personnel et éphémère : jamais indexé, jamais transmis
  // aux sites dont la page charge des ressources (en-tête `Referer`).
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

/** Ouvert en scannant le QR code d'un ordinateur : confirmer sa connexion depuis le téléphone. */
export default function ConnectDevicePage() {
  // Le code (`useParams`) n'est connu qu'à la requête : le reste de la page est prérendu.
  return (
    <Suspense fallback={<PageLoading />}>
      <DeviceLoginPage />
    </Suspense>
  )
}
