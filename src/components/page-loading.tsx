import { Spinner } from "@/components/ui/spinner"

/**
 * Chargement d'une page plein écran ouverte par un lien (invitation, appel,
 * connexion d'un ordinateur) : le même spinner centré que la page affiche
 * ensuite, le temps de lire l'adresse. Repli de leur `<Suspense>` : avec
 * `cacheComponents`, l'adresse (`useParams`) n'est connue qu'à la requête.
 */
export function PageLoading() {
  return (
    <main
      aria-busy
      className="flex min-h-dvh items-center justify-center px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]"
    >
      <Spinner size={24} className="text-muted-foreground" />
    </main>
  )
}
