import {
  Call02Icon,
  Message01Icon,
  Mic01Icon,
  Notification03Icon,
  PaintBoardIcon,
  Radio01Icon,
  Settings02Icon,
  UserGroupIcon,
  UserLock01Icon,
  UserMultiple02Icon,
} from "@hugeicons/core-free-icons"
import type { IconSvgElement } from "@hugeicons/react"
import type { FeatureAudience, FeatureCategoryId, FeatureEndpoint, FeatureStatus, FeatureSummary } from "../types"

/** L'icône et la teinte de chaque domaine : on le reconnaît d'un coup d'œil, partout. */
export const CATEGORY_STYLE: Record<FeatureCategoryId, { icon: IconSvgElement; tone: string }> = {
  account: { icon: UserLock01Icon, tone: "bg-sky-500/12 text-sky-700 dark:text-sky-300" },
  social: { icon: UserMultiple02Icon, tone: "bg-pink-500/12 text-pink-700 dark:text-pink-300" },
  messaging: { icon: Message01Icon, tone: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300" },
  voice: { icon: Mic01Icon, tone: "bg-voice/12 text-voice" },
  groups: { icon: UserGroupIcon, tone: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  calls: { icon: Call02Icon, tone: "bg-teal-500/12 text-teal-700 dark:text-teal-300" },
  live: { icon: Radio01Icon, tone: "bg-orange-500/12 text-orange-700 dark:text-orange-300" },
  notifications: { icon: Notification03Icon, tone: "bg-amber-500/14 text-amber-700 dark:text-amber-300" },
  personalization: { icon: PaintBoardIcon, tone: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300" },
  admin: { icon: Settings02Icon, tone: "bg-foreground/8 text-foreground/70" },
}

export const AUDIENCE_LABEL: Record<FeatureAudience, string> = {
  visitor: "Visiteur",
  user: "Utilisateur",
  "group-owner": "Propriétaire de groupe",
  "group-admin": "Admin de groupe",
  "call-host": "Hôte d’appel",
  guest: "Invité externe",
  admin: "Administrateur",
}

export const STATUS_LABEL: Record<FeatureStatus, string> = {
  stable: "Stable",
  beta: "Bêta",
}

export const METHOD_TONE: Record<FeatureEndpoint["method"], string> = {
  GET: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  POST: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  PUT: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  PATCH: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  DELETE: "bg-destructive/10 text-destructive",
}

const longDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" })

/** « 4 décembre 2026 », pour une date `AAAA-MM-JJ` (lue en heure locale, sans décalage). */
export function formatSince(since: string) {
  const [year, month, day] = since.split("-").map(Number)
  return longDate.format(new Date(year, month - 1, day))
}

/** Minuscules, sans accents : « Réécoute » se trouve en tapant « reecoute ». */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}

/**
 * La fiche correspond-elle à la recherche ? Chaque mot tapé doit se trouver
 * quelque part : titre, résumé, mots-clés, identifiant ou domaine.
 */
export function matchesSearch(feature: FeatureSummary, categoryLabel: string, words: string[]) {
  if (words.length === 0) return true
  const haystack = normalize(
    [feature.title, feature.summary, feature.slug, categoryLabel, ...feature.tags].join(" ")
  )
  return words.every((word) => haystack.includes(word))
}

/** Les mots d'une recherche, normalisés. */
export function searchWords(query: string) {
  return normalize(query).split(/\s+/).filter(Boolean)
}
