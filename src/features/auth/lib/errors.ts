/** Erreur telle que renvoyée par le client Better Auth. */
export interface AuthError {
  code?: string
  status?: number
}

/** Codes renvoyés par le serveur (`sse/src/auth/auth.constants.ts`). */
const MESSAGES: Record<string, string> = {
  /** Client (`lib/auth-client.ts`) : l'API n'a pas répondu. */
  NETWORK_ERROR: "Le serveur est injoignable. Vérifiez votre connexion et réessayez.",
  INVALID_EMAIL: "Cette adresse email n'est pas valide.",
  NAME_REQUIRED: "Indiquez un nom ou un pseudo.",
  NAME_TOO_LONG: "Ce nom est trop long.",
  ACCOUNT_EXISTS: "Un compte existe déjà avec cette adresse.",
  /** Inscription (Better Auth) : l'adresse a déjà un compte. */
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Un compte existe déjà avec cette adresse.",
  EMAIL_UNCHANGED: "C'est déjà l'adresse de votre compte.",
  /** Code reçu par email (`sse/src/auth/sign-in-code/`). */
  SIGN_IN_CODE_INVALID: "Ce n'est pas le bon code. Vérifiez-le, ou demandez-en un nouveau.",
  SIGN_IN_CODE_EXPIRED: "Cette demande a expiré. Recommencez pour recevoir un nouveau code.",
  SIGN_IN_CODE_TOO_MANY_ATTEMPTS: "Trop d'essais. Recommencez pour recevoir un nouveau code.",
  SIGN_IN_CODE_RESEND_TOO_SOON: "Un code vient de partir : patientez un instant avant d'en redemander un.",
  /** Action sensible sur un compte sans mot de passe. */
  PASSWORD_SETUP_REQUIRED: "Créez d'abord un mot de passe pour votre compte (section « Mot de passe »).",
  /** Connexion : adresse inconnue ou mot de passe faux (sans distinction). */
  INVALID_EMAIL_OR_PASSWORD: "Adresse ou mot de passe incorrect.",
  INVALID_PASSWORD: "Mot de passe incorrect.",
  PASSWORD_TOO_SHORT: "Ce mot de passe est trop court (12 caractères au moins).",
  PASSWORD_TOO_LONG: "Ce mot de passe est trop long.",
  PASSWORD_COMPROMISED:
    "Ce mot de passe figure dans une fuite de données connue : choisissez-en un autre, propre à cette application.",
  PASSWORD_ALREADY_SET: "Votre compte a déjà un mot de passe.",
  PASSWORD_NOT_ALLOWED: "Seul le titulaire du compte peut gérer son mot de passe.",
  /** Plugin Admin de Better Auth : compte suspendu par un administrateur. */
  BANNED_USER: "Ce compte a été suspendu. Contactez un administrateur si vous pensez qu'il s'agit d'une erreur.",
  /** Connexion par QR code. */
  QR_LOGIN_EXPIRED: "Ce code a expiré ou a déjà servi. Affichez-en un nouveau sur l'ordinateur, puis scannez-le.",
  QR_LOGIN_TAKEN: "Ce code est déjà en cours de confirmation sur un autre téléphone.",
  QR_LOGIN_NOT_ALLOWED: "Ce compte ne peut pas connecter un autre appareil de cette façon.",
  QR_LOGIN_BUSY: "Le service est très demandé. Réessayez dans un instant.",
  /** Clés d'accès (plugin passkey de Better Auth). */
  PASSKEY_NOT_ALLOWED: "Les clés d'accès ne sont pas disponibles pour ce compte.",
  PASSKEY_NOT_FOUND: "Cette clé d'accès n'est plus liée à un compte. Connectez-vous autrement, puis créez-en une nouvelle.",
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
  KNOWN_DEVICES_NOT_ALLOWED: "Seul le titulaire du compte gère ses appareils de confiance.",
}

/** Erreur d'un formulaire : du serveur (traduite à l'affichage) ou de saisie (déjà en clair). */
export type FormIssue = AuthError | { message: string }

export function getFormIssueMessage(issue: FormIssue) {
  return isServerError(issue) ? getAuthErrorMessage(issue) : issue.message
}

/** Les erreurs du serveur portent aussi un `message`, en anglais : on se fie au statut. */
function isServerError(issue: FormIssue): issue is AuthError {
  return "status" in issue || "code" in issue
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
