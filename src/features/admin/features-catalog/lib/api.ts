import { apiFetch } from "@/lib/api"
import type { FeatureCatalog, FeatureDoc } from "../types"

/**
 * Le catalogue ne change qu'avec un déploiement du serveur : chargé une fois
 * par visite, il sert à l'annuaire comme aux fiches (titres des fiches liées),
 * et le retour à l'annuaire est instantané. Un échec n'est pas gardé.
 */
let catalogRequest: Promise<FeatureCatalog> | null = null

export function loadFeatureCatalog(): Promise<FeatureCatalog> {
  catalogRequest ??= apiFetch<FeatureCatalog>("/admin/features").catch((error: unknown) => {
    catalogRequest = null
    throw error
  })
  return catalogRequest
}

const featureRequests = new Map<string, Promise<FeatureDoc>>()

/** Une fiche complète, gardée pour la visite (aller-retour entre fiches liées). */
export function loadFeature(slug: string): Promise<FeatureDoc> {
  let request = featureRequests.get(slug)
  if (!request) {
    request = apiFetch<FeatureDoc>(`/admin/features/${encodeURIComponent(slug)}`).catch((error: unknown) => {
      featureRequests.delete(slug)
      throw error
    })
    featureRequests.set(slug, request)
  }
  return request
}
