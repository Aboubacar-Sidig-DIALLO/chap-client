"use client"

import { useEffect, useEffectEvent, useState } from "react"
import { useNow } from "@/features/social/hooks/use-now"
import { getErrorMessage } from "@/lib/api"
import { invitesApi, inviteUrl } from "../lib/api"
import type { CreatedInvite, InviteTarget, InviteVoice } from "../types"

/** Où en est le lien affiché. */
export type InviteLinkState =
  | { status: "loading" }
  | { status: "ready"; invite: CreatedInvite }
  /** Désactivé par son auteur : il ne marche plus. */
  | { status: "revoked" }
  | { status: "error"; message: string }

/**
 * L'invitation de l'utilisateur vers `target`, telle qu'on la montre : le
 * lien, le temps qu'il lui reste (rafraîchi chaque seconde), et de quoi en
 * générer un nouveau ou le désactiver. À monter à l'ouverture de la fenêtre :
 * elle réaffiche l'invitation encore valable, ou en crée une.
 * `friendshipExpiresAt` (ISO 8601) : invitation à être amis tempo
 * jusqu'à cette date ; la changer donne un autre lien.
 */
export function useInviteLink(target: InviteTarget, friendshipExpiresAt: string | null = null) {
  const [state, setState] = useState<InviteLinkState>({ status: "loading" })
  const [isBusy, setIsBusy] = useState(false)
  /** Le mot vocal changé ici ; `undefined` : celui que donne le serveur avec le lien. */
  const [changedVoice, setChangedVoice] = useState<InviteVoice | null | undefined>(undefined)
  const now = useNow(1000)

  /** Demande l'invitation (`renew` : une nouvelle, l'ancien lien cesse de marcher). */
  async function request(renew: boolean) {
    try {
      setState({ status: "ready", invite: await invitesApi.create(target, renew, friendshipExpiresAt) })
    } catch (error) {
      setState({ status: "error", message: getErrorMessage(error) })
    }
  }

  // À l'ouverture (ou quand la durée change) : l'invitation encore valable, ou
  // une nouvelle. Une réponse arrivée après la fermeture est ignorée.
  const fetchCurrent = useEffectEvent(() => invitesApi.create(target, false, friendshipExpiresAt))
  const targetKey = target.type === "group" ? `group:${target.groupId}` : "friend"
  useEffect(() => {
    let isCurrent = true
    fetchCurrent().then(
      (invite) => isCurrent && setState({ status: "ready", invite }),
      (error: unknown) => isCurrent && setState({ status: "error", message: getErrorMessage(error) })
    )
    return () => {
      isCurrent = false
    }
  }, [targetKey, friendshipExpiresAt])

  async function run(action: () => Promise<void>) {
    setIsBusy(true)
    await action()
    setIsBusy(false)
  }

  // Le lien d'une autre durée, le temps que le nouveau arrive, ne se partage
  // pas ; le reste de la fenêtre (mot vocal, actions) ne bouge pas pour autant.
  const loaded = state.status === "ready" ? state.invite : null
  const invite = loaded && sameEnd(loaded.friendshipExpiresAt, friendshipExpiresAt) ? loaded : null
  const remainingMs = invite ? Math.max(0, Date.parse(invite.expiresAt) - now) : 0
  // Le mot vocal suit toutes les invitations vers la même cible, quelle que soit leur durée.
  const voice = changedVoice !== undefined ? changedVoice : (loaded?.voice ?? null)

  return {
    state,
    /** Premier chargement, ou nouveau lien pour une autre durée : le QR code attend. */
    isLoading: state.status === "loading" || (loaded !== null && invite === null),
    /** Lien complet à partager ; `null` sans invitation valable. */
    url: invite && remainingMs > 0 ? inviteUrl(invite.token) : null,
    token: invite?.token ?? null,
    remainingMs,
    isExpired: invite !== null && remainingMs === 0,
    /** Une demande (nouveau lien, désactivation) est en cours. */
    isBusy,
    /** Le mot vocal de l'invitation (le même pour les liens renouvelés). */
    voice,
    /** Attache (`attachmentId`) ou retire (`null`) le mot vocal ; lève une erreur en cas d'échec. */
    setVoice: async (attachmentId: string | null) => {
      const result = await invitesApi.setVoice(target, attachmentId)
      setChangedVoice(result.voice)
    },
    renew: () => run(() => request(true)),
    revoke: () =>
      run(async () => {
        if (!invite) return
        try {
          await invitesApi.revoke(invite.token)
          setState({ status: "revoked" })
        } catch (error) {
          setState({ status: "error", message: getErrorMessage(error) })
        }
      }),
  }
}

/** Deux fins d'amitié (ISO 8601, ou `null` pour « pour de bon ») désignent le même instant. */
function sameEnd(a: string | null, b: string | null) {
  if (a === null || b === null) return a === b
  return Date.parse(a) === Date.parse(b)
}
