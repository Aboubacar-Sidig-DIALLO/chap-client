"use client"

import { ErrorView, type ErrorBoundaryProps } from "@/features/errors/components/error-view"

/**
 * Erreur dans une conversation ou l'accueil : elle reste à sa place, à côté
 * de la barre latérale, qui continue de fonctionner (on peut ouvrir une autre
 * conversation sans recharger).
 */
export default function MessagingError({ error, retry }: ErrorBoundaryProps) {
  return <ErrorView error={error} retry={retry} fullScreen={false} />
}
