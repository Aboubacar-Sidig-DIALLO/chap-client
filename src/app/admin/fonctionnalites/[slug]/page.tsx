import { Suspense } from "react"
import type { Metadata } from "next"
import { PageLoading } from "@/components/page-loading"
import { FeaturePage } from "@/features/admin/features-catalog/components/features-pages"

export const metadata: Metadata = { title: "Fiche · Administration", robots: { index: false, follow: false } }

/** Fiche d'une fonctionnalité de l'annuaire. */
export default function AdminFeature() {
  // La fiche (`useParams`) n'est connue qu'à la requête : le reste de la page est prérendu.
  return (
    <Suspense fallback={<PageLoading />}>
      <FeaturePage />
    </Suspense>
  )
}
