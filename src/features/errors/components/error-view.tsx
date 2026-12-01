"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowReloadHorizontalIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { ROUTES } from "@/features/auth/lib/routes"
import { ERROR_COPY, OFFLINE_COPY, sectionOf, type StatusCopy } from "../lib/sections"
import { STATUS_ACTION_CLASS, StatusPage } from "./status-page"

/** Ce que Next.js donne à une page d'erreur. */
export interface ErrorBoundaryProps {
  /** Ce qui a été levé : une `Error` côté serveur, n'importe quoi côté client. */
  error: unknown
  /** Recharge les données de la page, puis la réaffiche. */
  retry: () => void
}

const EXIT_CLASS = buttonVariants({ variant: "outline", size: "lg", className: STATUS_ACTION_CLASS })

/**
 * Erreur inattendue dans une page : les mots et la sortie suivent la partie
 * de l'application touchée (déduite de l'adresse).
 */
export function ErrorView({ error, retry, fullScreen }: ErrorBoundaryProps & { fullScreen?: boolean }) {
  const copy = ERROR_COPY[sectionOf(usePathname())]

  return (
    <ErrorPage
      error={error}
      retry={retry}
      copy={copy}
      fullScreen={fullScreen}
      exit={
        <Link href={copy.exit.href} className={EXIT_CLASS}>
          {copy.exit.label}
        </Link>
      }
    />
  )
}

/**
 * « 500 » : le layout racine a échoué, et avec lui le routage de Next.js.
 * Rien ici n'en dépend : la sortie est un lien classique, qui recharge une
 * application neuve.
 */
export function GlobalErrorView({ error, retry }: ErrorBoundaryProps) {
  const copy = ERROR_COPY.app
  return (
    <ErrorPage
      error={error}
      retry={retry}
      copy={copy}
      code="500"
      exit={
        <a href={ROUTES.home} className={EXIT_CLASS}>
          {copy.exit.label}
        </a>
      }
    />
  )
}

/** En ligne ou non, suivi en direct (toujours « en ligne » côté serveur). */
function useIsOnline() {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("online", onChange)
      window.addEventListener("offline", onChange)
      return () => {
        window.removeEventListener("online", onChange)
        window.removeEventListener("offline", onChange)
      }
    },
    () => navigator.onLine,
    () => true
  )
}

interface ErrorPageProps extends ErrorBoundaryProps {
  copy: StatusCopy
  /** Le lien de sortie, déjà construit (lien de Next.js, ou lien classique). */
  exit: React.ReactNode
  code?: string
  fullScreen?: boolean
}

/**
 * On rassure, on propose de réessayer (le plus souvent, cela suffit) et une
 * sortie. Hors ligne, on le dit, et la page se recharge d'elle-même au
 * retour du réseau.
 *
 * Sécurité : jamais le détail de l'erreur en production (il peut contenir
 * des données sensibles), seulement sa référence (`digest`), qui permet de
 * la retrouver dans les journaux du serveur.
 */
function ErrorPage({ error, retry, copy, exit, code, fullScreen }: ErrorPageProps) {
  const isOnline = useIsOnline()
  const [isRetrying, setIsRetrying] = useState(false)
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null
  const detail = process.env.NODE_ENV === "development" && error instanceof Error ? error.message : null

  // Pour les journaux du navigateur (et un futur service de suivi des erreurs).
  useEffect(() => {
    console.error(error)
  }, [error])

  // Le réseau revient après une coupure : on réessaie sans attendre un geste.
  const wasOfflineRef = useRef(false)
  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true
    } else if (wasOfflineRef.current) {
      wasOfflineRef.current = false
      retry()
    }
  }, [isOnline, retry])

  function handleRetry() {
    setIsRetrying(true)
    retry()
    // Si l'erreur revient, la page reste là : le bouton redevient utilisable.
    window.setTimeout(() => setIsRetrying(false), 1500)
  }

  const { icon, title, description } = isOnline ? copy : OFFLINE_COPY

  return (
    <StatusPage
      code={code}
      icon={icon}
      title={title}
      description={description}
      tone={isOnline ? "voice" : "muted"}
      fullScreen={fullScreen}
      actions={
        <>
          {exit}
          <Button size="lg" onClick={handleRetry} disabled={isRetrying} className={STATUS_ACTION_CLASS}>
            {isRetrying ? (
              <Spinner />
            ) : (
              <HugeiconsIcon icon={ArrowReloadHorizontalIcon} strokeWidth={2} data-icon="inline-start" />
            )}
            Réessayer
          </Button>
        </>
      }
      footnote={
        (digest || detail) && (
          <>
            {detail && <p className="mb-2 max-w-sm font-mono text-destructive">{detail}</p>}
            {digest && (
              <p>
                Référence : <span className="font-mono select-all">{digest}</span>
              </p>
            )}
          </>
        )
      }
    />
  )
}
