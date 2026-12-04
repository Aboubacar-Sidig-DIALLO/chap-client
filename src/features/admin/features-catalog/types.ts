/**
 * Annuaire des fonctionnalités — contrat à garder synchronisé avec le serveur
 * (`sse/src/admin/features/feature-catalog.types.ts`), qui détient le contenu.
 */

export type FeatureCategoryId =
  | "account"
  | "social"
  | "messaging"
  | "voice"
  | "groups"
  | "calls"
  | "live"
  | "notifications"
  | "personalization"
  | "admin"

export type FeatureAudience = "visitor" | "user" | "group-owner" | "group-admin" | "call-host" | "guest" | "admin"

export type FeatureStatus = "stable" | "beta"

export interface FeatureCategory {
  id: FeatureCategoryId
  label: string
  description: string
}

export interface FeatureSummary {
  slug: string
  title: string
  category: FeatureCategoryId
  summary: string
  status: FeatureStatus
  /** Date de première mise en place (AAAA-MM-JJ). */
  since: string
  audience: FeatureAudience[]
  tags: string[]
}

export interface FeatureCatalog {
  categories: FeatureCategory[]
  features: FeatureSummary[]
}

export interface FeatureEndpoint {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  path: string
  description: string
}

export interface FeatureSocketEvent {
  name: string
  direction: "client-to-server" | "server-to-client"
  description: string
}

export interface FeatureConstant {
  name: string
  value: string
  description: string
}

export interface FeatureFile {
  repo: "backend" | "frontend"
  path: string
  role: string
}

export interface FeatureDecision {
  choice: string
  reason: string
}

export interface FeatureScenario {
  title: string
  steps: string[]
}

/** Une fiche complète. Ses textes peuvent contenir du `code` et du **gras**. */
export interface FeatureDoc extends FeatureSummary {
  functional: {
    overview: string[]
    rules: string[]
    scenarios: FeatureScenario[]
    edgeCases: string[]
  }
  technical: {
    overview: string[]
    endpoints: FeatureEndpoint[]
    socketEvents: FeatureSocketEvent[]
    models: string[]
    routes: string[]
    constants: FeatureConstant[]
    security: string[]
  }
  implementation: {
    overview: string[]
    flow: string[]
    decisions: FeatureDecision[]
    files: FeatureFile[]
  }
  related: string[]
}
