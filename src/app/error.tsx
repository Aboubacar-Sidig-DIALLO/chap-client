"use client"

import { ErrorView, type ErrorBoundaryProps } from "@/features/errors/components/error-view"

/**
 * Erreur inattendue dans une page : le reste de l'application (layout racine,
 * appels entrants, thème) continue de fonctionner autour. Les mots suivent la
 * partie de l'application touchée.
 */
export default function RootError({ error, retry }: ErrorBoundaryProps) {
  return <ErrorView error={error} retry={retry} />
}
