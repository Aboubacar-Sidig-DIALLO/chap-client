"use client"

import { useEffect, useState } from "react"
import { usePageVisible } from "@/features/chat/hooks/use-page-visible"
import { authClient } from "@/lib/auth-client"
import { getAuthErrorMessage } from "../lib/errors"
import { QR_LOGIN_POLL_MS, QR_LOGIN_RENEW_BEFORE_MS } from "../lib/qr-login"
import type { QrLoginTicket } from "../lib/qr-login-client"

/**
 * Ce que montre l'ordinateur :
 * - `loading` : un code est en route ;
 * - `ready` : le QR code à scanner (renouvelé tout seul avant d'expirer) ;
 * - `scanned` : un téléphone l'a ouvert, on attend sa confirmation ;
 * - `signing-in` : confirmé, la session s'ouvre ;
 * - `denied` : refusé sur le téléphone ;
 * - `error` : le serveur n'a pas pu fournir de code.
 */
export type QrLoginView =
  | { phase: "loading" }
  | { phase: "ready"; code: string }
  | { phase: "scanned" }
  | { phase: "signing-in" }
  | { phase: "denied" }
  | { phase: "error"; message: string }

/**
 * Connexion de cet ordinateur par QR code : demande un code, puis interroge
 * le serveur à intervalle régulier avec son secret (qui ne quitte jamais cet
 * onglet). Confirmée sur le téléphone, la session s'ouvre ici et la page de
 * connexion s'en va d'elle-même (`useSession`). Rien ne tourne quand
 * `enabled` est faux ou que l'onglet est masqué ; au retour, un code neuf.
 */
export function useQrLogin({ enabled }: { enabled: boolean }) {
  const isVisible = usePageVisible()
  const isActive = enabled && isVisible
  const [view, setView] = useState<QrLoginView>({ phase: "loading" })
  /** Incrémenté pour repartir d'un code neuf (après un refus, une erreur, une annulation). */
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (!isActive) return
    let isCancelled = false
    let ticket: QrLoginTicket | null = null
    let timer: ReturnType<typeof setTimeout> | undefined

    function pollLater() {
      timer = setTimeout(() => void poll(), QR_LOGIN_POLL_MS)
    }

    async function renew() {
      const { data, error } = await authClient.startQrLogin(ticket ? { replaces: ticket.secret } : {})
      if (isCancelled) return
      if (!data) {
        setView({ phase: "error", message: getAuthErrorMessage(error ?? {}) })
        return
      }
      ticket = data
      setView({ phase: "ready", code: data.code })
      pollLater()
    }

    async function poll() {
      if (!ticket) return
      const { data } = await authClient.pollQrLogin({ secret: ticket.secret })
      if (isCancelled) return
      // Réseau coupé, limite atteinte : on réessaie au prochain tour, sans alarmer.
      if (!data) return pollLater()

      switch (data.status) {
        case "signed-in":
          return setView({ phase: "signing-in" })
        case "denied":
          return setView({ phase: "denied" })
        case "scanned":
          setView({ phase: "scanned" })
          return pollLater()
        case "expired":
          // Pas scanné à temps, ou pas confirmé : un code neuf, sans rien dire.
          return void renew()
        case "pending":
          if (Date.parse(ticket.expiresAt) - Date.now() < QR_LOGIN_RENEW_BEFORE_MS) return void renew()
          return pollLater()
      }
    }

    void renew()
    return () => {
      isCancelled = true
      clearTimeout(timer)
    }
  }, [isActive, round])

  return {
    view,
    /** Abandonne la demande en cours et affiche un code neuf. */
    restart: () => {
      setView({ phase: "loading" })
      setRound((current) => current + 1)
    },
  }
}
