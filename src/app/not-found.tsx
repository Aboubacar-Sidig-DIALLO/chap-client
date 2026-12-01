import type { Metadata } from "next"
import { NotFoundView } from "@/features/errors/components/not-found-view"

export const metadata: Metadata = { title: "Page introuvable" }

/**
 * 404, pour toute l'application : une adresse qui ne mène nulle part, ou un
 * `notFound()`. Les mots suivent la partie visée (conversation, invitation…).
 */
export default function NotFound() {
  return <NotFoundView />
}
