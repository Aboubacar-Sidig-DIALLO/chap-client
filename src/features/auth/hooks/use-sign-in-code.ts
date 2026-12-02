"use client"

import { useEffect, useState } from "react"
import { authClient } from "@/lib/auth-client"
import type { AuthError } from "../lib/errors"
import { refreshSession } from "../lib/session-signal"
import type { SignInCodeDelivery } from "../lib/sign-in-code-client"

/** Le temps de voir « Vérifié » avant que la page ne passe à la suite. */
const VERIFIED_PAUSE_MS = 900

/** La demande est terminée : le code ne servira plus, il faut recommencer. */
const REQUEST_IS_OVER = new Set(["SIGN_IN_CODE_EXPIRED", "SIGN_IN_CODE_TOO_MANY_ATTEMPTS"])

/** Un mauvais code : le champ le dit lui-même (il tremble, puis se vide). */
const WRONG_CODE = "SIGN_IN_CODE_INVALID"

/** Envoie le code au serveur : son erreur, ou `null` s'il est juste. */
export type CodeCheck = (code: string) => Promise<{ error: AuthError | null }>

/** Par défaut, le code ouvre la session ; la page passe ensuite à la suite. */
const openSession: CodeCheck = (code) => authClient.verifySignInCode({ code })

interface UseSignInCodeOptions {
  /** Ce que vérifie le code (par défaut : ouvrir la session). */
  check?: CodeCheck
  /** Après « Vérifié » (par défaut : relire la session). */
  onVerified?: () => void
}

/**
 * Le code reçu par email. Au départ, le serveur dit si le code est bien parti
 * (les envois sont plafonnés contre les abus) et quand en redemander un.
 * `verify` envoie le code et dit s'il est juste (le champ réagit en
 * conséquence) ; juste, la session est ouverte (ou, pour un mot de passe
 * oublié, l'étape suivante s'ouvre) après un court instant. `resend` en
 * demande un nouveau, et renvoie l'attente avant le suivant.
 */
export function useSignInCode({ check = openSession, onVerified = refreshSession }: UseSignInCodeOptions = {}) {
  const [delivery, setDelivery] = useState<SignInCodeDelivery | null>(null)
  const [error, setError] = useState<AuthError | null>(null)
  /** Le dernier renvoi a été refusé par les plafonds d'envoi. */
  const [isThrottled, setIsThrottled] = useState(false)
  /** Change à chaque refus : le champ repart avec le vrai décompte du serveur. */
  const [round, setRound] = useState(0)

  useEffect(() => {
    let isCancelled = false
    void authClient.getSignInCodeStatus().then(({ data, error: statusError }) => {
      if (isCancelled) return
      if (data) setDelivery(data)
      else setError(statusError)
    })
    return () => {
      isCancelled = true
    }
  }, [])

  async function verify(code: string): Promise<boolean> {
    setError(null)
    const { error: verifyError } = await check(code)
    if (!verifyError) {
      setTimeout(onVerified, VERIFIED_PAUSE_MS)
      return true
    }
    setError(verifyError)
    return false
  }

  /** Secondes avant le prochain renvoi. Lève l'erreur pour que le bouton affiche son échec. */
  async function resend(): Promise<number> {
    setError(null)
    const { data, error: resendError } = await authClient.resendSignInCode()
    if (!data) {
      setError(resendError)
      throw resendError
    }
    setIsThrottled(!data.isSent)
    if (data.isSent) {
      setDelivery({ isSent: true, resendIn: data.resendIn })
      return data.resendIn
    }
    // Plafond atteint : rien n'est parti (pas d'« Envoyé »), l'ancien code reste
    // valable, et le champ repart avec l'attente imposée.
    setDelivery((current) => ({ isSent: current?.isSent ?? false, resendIn: data.resendIn }))
    setRound((current) => current + 1)
    return data.resendIn
  }

  return {
    /** `null` tant que le serveur n'a pas répondu. */
    delivery,
    isThrottled,
    /** Clé du champ : il repart de zéro (décompte compris) quand elle change. */
    round,
    verify,
    resend,
    /** Erreur à afficher sous le champ (un mauvais code, le champ le montre déjà). */
    message: error && error.code !== WRONG_CODE ? error : null,
    isOver: Boolean(error?.code && REQUEST_IS_OVER.has(error.code)),
  }
}
