import {
  Alert02Icon,
  Call02Icon,
  Comment01Icon,
  ComputerPhoneSyncIcon,
  Link01Icon,
  Search01Icon,
  ShieldUserIcon,
  UserCircleIcon,
  WifiDisconnected01Icon,
} from "@hugeicons/core-free-icons"
import type { IconSvgElement } from "@hugeicons/react"
import { ROUTES } from "@/features/auth/lib/routes"

/**
 * Les grandes parties de l'application : chacune a ses propres pages
 * « introuvable » et « erreur », dans ses mots à elle.
 */
export type AppSection = "app" | "conversation" | "invite" | "call" | "device-login" | "auth" | "profile" | "admin"

/** La partie de l'application à laquelle appartient une adresse. */
export function sectionOf(pathname: string | null): AppSection {
  const [first] = (pathname ?? "/").split("/").filter(Boolean)
  switch (first) {
    case "amis":
    case "groupes":
      return "conversation"
    case "invitation":
      return "invite"
    case "appel":
      return "call"
    case "connecter":
      return "device-login"
    case "connexion":
    case "inscription":
      return "auth"
    case "profil":
      return "profile"
    case "admin":
      return "admin"
    default:
      return "app"
  }
}

/** Ce qu'une page d'état dit, et où elle propose d'aller. */
export interface StatusCopy {
  icon: IconSvgElement
  title: string
  description: string
  /** La sortie la plus utile depuis cette partie de l'application. */
  exit: { label: string; href: string }
}

const HOME = { label: "Retour à l'accueil", href: ROUTES.home }

/** 404 : l'adresse ne mène nulle part. */
export const NOT_FOUND_COPY: Record<AppSection, StatusCopy> = {
  app: {
    icon: Search01Icon,
    title: "Page introuvable",
    description: "Cette page n'existe pas, ou plus. Vérifiez l'adresse, ou repartez de l'accueil.",
    exit: HOME,
  },
  conversation: {
    icon: Comment01Icon,
    title: "Conversation introuvable",
    description: "Ce lien ne mène à aucune conversation : l'adresse est peut-être incomplète.",
    exit: { label: "Voir mes conversations", href: ROUTES.home },
  },
  invite: {
    icon: Link01Icon,
    title: "Invitation introuvable",
    description: "Ce lien d'invitation n'existe pas ou a expiré. Demandez-en un nouveau à qui vous l'a envoyé.",
    exit: HOME,
  },
  call: {
    icon: Call02Icon,
    title: "Appel introuvable",
    description: "Ce lien d'appel n'existe pas ou a expiré. Demandez-en un nouveau à qui vous l'a envoyé.",
    exit: HOME,
  },
  "device-login": {
    icon: ComputerPhoneSyncIcon,
    title: "Code introuvable",
    description: "Ce code de connexion n'existe pas ou a expiré. Affichez-en un nouveau sur l'ordinateur.",
    exit: HOME,
  },
  auth: {
    icon: Search01Icon,
    title: "Page introuvable",
    description: "Cette page n'existe pas. Connectez-vous depuis la page de connexion.",
    exit: { label: "Se connecter", href: ROUTES.signIn },
  },
  profile: {
    icon: UserCircleIcon,
    title: "Page introuvable",
    description: "Cette page de votre profil n'existe pas.",
    exit: { label: "Voir mon profil", href: ROUTES.profile },
  },
  admin: {
    icon: ShieldUserIcon,
    title: "Page introuvable",
    description: "Cette page de l'administration n'existe pas.",
    exit: { label: "Retour à l'administration", href: ROUTES.admin },
  },
}

/** Erreur inattendue : ce n'est pas la faute de l'utilisateur, et réessayer suffit souvent. */
export const ERROR_COPY: Record<AppSection, StatusCopy> = {
  app: {
    icon: Alert02Icon,
    title: "Un imprévu est survenu",
    description: "Ce n'est pas de votre fait. Réessayez : la plupart du temps, cela suffit.",
    exit: HOME,
  },
  conversation: {
    icon: Comment01Icon,
    title: "Impossible d'afficher la conversation",
    description: "Vos messages ne sont pas perdus. Réessayez dans un instant.",
    exit: { label: "Voir mes conversations", href: ROUTES.home },
  },
  invite: {
    icon: Link01Icon,
    title: "Impossible d'ouvrir l'invitation",
    description: "Réessayez dans un instant. Si le problème continue, demandez un nouveau lien.",
    exit: HOME,
  },
  call: {
    icon: Call02Icon,
    title: "L'appel a rencontré un problème",
    description: "Réessayez pour le rejoindre : votre place vous attend.",
    exit: HOME,
  },
  "device-login": {
    icon: ComputerPhoneSyncIcon,
    title: "Connexion impossible pour l'instant",
    description: "Réessayez, ou affichez un nouveau code sur l'ordinateur.",
    exit: HOME,
  },
  auth: {
    icon: Alert02Icon,
    title: "La connexion a rencontré un problème",
    description: "Ce n'est pas de votre fait. Réessayez dans un instant.",
    exit: { label: "Retour à la connexion", href: ROUTES.signIn },
  },
  profile: {
    icon: UserCircleIcon,
    title: "Impossible d'afficher votre profil",
    description: "Vos réglages ne sont pas perdus. Réessayez dans un instant.",
    exit: HOME,
  },
  admin: {
    icon: ShieldUserIcon,
    title: "L'administration a rencontré un problème",
    description: "Aucune action n'a été appliquée à moitié. Réessayez dans un instant.",
    exit: HOME,
  },
}

/** Hors ligne : rien n'est cassé, il suffit d'attendre le réseau. */
export const OFFLINE_COPY: Omit<StatusCopy, "exit"> = {
  icon: WifiDisconnected01Icon,
  title: "Vous êtes hors ligne",
  description: "Vérifiez votre connexion : la page se recharge d'elle-même dès qu'elle revient.",
}
