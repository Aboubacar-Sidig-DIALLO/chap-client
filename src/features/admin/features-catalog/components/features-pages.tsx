"use client"

import { useParams } from "next/navigation"
import { AdminGate } from "../../components/admin-page"
import { FeatureDetailScreen } from "./feature-detail-screen"
import { FeaturesScreen } from "./features-screen"

/** L'annuaire des fonctionnalités, réservé aux administrateurs (le serveur le vérifie aussi). */
export function FeaturesPage() {
  return <AdminGate>{() => <FeaturesScreen />}</AdminGate>
}

/** Une fiche de l'annuaire, réservée aux administrateurs. */
export function FeaturePage() {
  const { slug } = useParams<{ slug: string }>()
  return <AdminGate>{() => <FeatureDetailScreen slug={slug} />}</AdminGate>
}
