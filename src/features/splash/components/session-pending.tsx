import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import { SplashScreen } from "./splash-screen"

interface SessionPendingProps {
  className?: string
  /** Libellé accessible pendant la vérification de session. */
  label?: string
}

/**
 * Attente de session responsive : splash de lancement sur mobile, spinner
 * discret sur grand écran. Aucune logique d'auth ici — pure UI d'attente.
 */
export function SessionPending({
  className,
  label = "Vérification de la session…",
}: SessionPendingProps) {
  return (
    <>
      <SplashScreen className={cn("md:hidden", className)} label={label} />
      <div
        role="status"
        aria-busy
        aria-live="polite"
        className={cn(
          "hidden min-h-dvh flex-1 items-center justify-center md:flex",
          className
        )}
      >
        <Spinner size={24} className="text-muted-foreground" />
        <span className="sr-only">{label}</span>
      </div>
    </>
  )
}
