/** Nom de l'application : titre des pages, écran d'accueil, barre latérale. */
export const APP_NAME = "Chat"

/** URL de l'API NestJS : HTTP, Socket.io et authentification (`/api/auth`). */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"

/**
 * Un code envoyé par email est-il exigé à l'inscription et à la connexion
 * depuis un nouvel appareil ? À régler comme `EMAIL_VERIFICATION` côté API
 * (désactivé par défaut). C'est le serveur qui décide : seules les consignes
 * affichées en dépendent.
 */
export const EMAIL_VERIFICATION = process.env.NEXT_PUBLIC_EMAIL_VERIFICATION === "true"
