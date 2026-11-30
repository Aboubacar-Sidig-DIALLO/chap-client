import type { Metadata } from "next"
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
  return <DeviceLoginPage />
}
