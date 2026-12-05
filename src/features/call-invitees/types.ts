/** Aperçu d'une invitation à un appel entre amis, avant d'entrer. */
export interface CallInvitePreview {
  inviterName: string
  peerName: string
  participantCount: number
  title: string
  /** L’hôte d’un appel à plusieurs : entre sans « accepter une invitation ». */
  isHost: boolean
}

/** Réponse de `POST /call-invites/adhoc`. */
export interface StartedAdhocCall {
  token: string
  title: string
}
