import { Suspense } from "react"
import type { Metadata } from "next"
import { PageLoading } from "@/components/page-loading"
import { FeaturesPage } from "@/features/admin/features-catalog/components/features-pages"

export const metadata: Metadata = { title: "Fonctionnalités · Administration", robots: { index: false, follow: false } }

/** Annuaire des fonctionnalités : spécifications fonctionnelle et technique, implémentation. */
export default function AdminFeatures() {
  // La recherche (`useSearchParams`) n'est connue qu'à la requête : le reste de la page est prérendu.
  return (
    <Suspense fallback={<PageLoading />}>
      <FeaturesPage />
    </Suspense>
  )
}
