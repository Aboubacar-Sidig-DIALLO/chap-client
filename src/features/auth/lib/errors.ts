/** Erreur telle que renvoyée par le client Better Auth. */
export interface AuthError {
  code?: string
  status?: number
}

/** Codes renvoyés par le serveur (`sse/src/auth/auth.constants.ts`). */
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL: "Cette adresse email n'est pas valide.",
  NAME_REQUIRED: "Indiquez un nom ou un pseudo.",
  NAME_TOO_LONG: "Ce nom est trop long.",
  ACCOUNT_EXISTS: "Un compte existe déjà avec cette adresse.",
  ACCOUNT_NOT_FOUND: "Aucun compte n'est associé à cette adresse.",
  EMAIL_UNCHANGED: "C'est déjà l'adresse de votre compte.",
  EMAIL_MISMATCH: "Ce n'est pas l'adresse de votre compte.",
  /** Plugin Admin de Better Auth : compte suspendu par un administrateur. */
  /** Connexion d'un administrateur : adresse inconnue ou mot de passe faux (sans distinction). */
  INVALID_EMAIL_OR_PASSWORD: "Adresse ou mot de passe incorrect.",
  /** Changement de mot de passe : le mot de passe actuel saisi est faux. */
  INVALID_PASSWORD: "Le mot de passe actuel est incorrect.",
  PASSWORD_TOO_SHORT: "Ce mot de passe est trop court (12 caractères au moins).",
  PASSWORD_TOO_LONG: "Ce mot de passe est trop long.",
  BANNED_USER: "Ce compte a été suspendu. Contactez un administrateur si vous pensez qu'il s'agit d'une erreur.",
  /** Connexion par QR code. */
  QR_LOGIN_EXPIRED: "Ce code a expiré ou a déjà servi. Affichez-en un nouveau sur l'ordinateur, puis scannez-le.",
  QR_LOGIN_TAKEN: "Ce code est déjà en cours de confirmation sur un autre téléphone.",
  QR_LOGIN_NOT_ALLOWED: "Ce compte ne peut pas connecter un autre appareil de cette façon.",
  QR_LOGIN_BUSY: "Le service est très demandé. Réessayez dans un instant.",
  /** Clés d'accès (plugin passkey de Better Auth). */
  PASSKEY_NOT_ALLOWED: "Les clés d'accès ne sont pas disponibles pour ce compte.",
  PASSKEY_NOT_FOUND: "Cette clé d'accès n'est plus liée à un compte. Connectez-vous par email, puis créez-en une nouvelle.",
  AUTHENTICATION_FAILED: "La clé d'accès n'a pas pu être vérifiée. Réessayez.",
  PASSKEY_INSECURE_CONTEXT:
    "Les clés d'accès demandent une connexion sécurisée (https). Ouvrez l'application à son adresse https, ou connectez-vous par email.",
  PASSKEY_UNSUPPORTED:
    "Ce navigateur ne gère pas les clés d'accès. Essayez avec un navigateur à jour, ou connectez-vous par email.",
  CHALLENGE_NOT_FOUND: "La demande a expiré. Réessayez.",
  PREVIOUSLY_REGISTERED: "Cet appareil a déjà une clé d'accès pour votre compte.",
  FAILED_TO_VERIFY_REGISTRATION: "La clé d'accès n'a pas pu être enregistrée. Réessayez.",
  /** Appareils connectés. */
  DEVICES_NOT_ALLOWED: "Seul le titulaire du compte peut déconnecter ses appareils.",
  DEVICE_IS_CURRENT: "C'est cet appareil : utilisez « Se déconnecter ».",
}

export function getAuthErrorMessage(error: AuthError) {
  if (error.status === 429) {
    return "Trop de tentatives. Patientez une minute avant de réessayer."
  }
  return (
    (error.code && MESSAGES[error.code]) ??
    "Une erreur est survenue. Vérifiez votre connexion et réessayez."
  )
}
