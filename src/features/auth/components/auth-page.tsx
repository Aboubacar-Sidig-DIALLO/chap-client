"use client"

import { Suspense, useEffect } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { UserAdd01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { SessionPending } from "@/features/splash/components/session-pending"
import { authClient } from "@/lib/auth-client"
import { authHref, NEXT_PARAM, ROUTES, safeNextPath } from "../lib/routes"
import { AuthShell } from "./auth-shell"
import { usePasskeySignIn } from "../hooks/use-passkey-sign-in"
import { SignInAlternatives } from "./sign-in-alternatives"
import { SignInMethods } from "./sign-in-methods"
import { EmailCodeStep } from "./email-code-step"
import { SignUpForm } from "./sign-up-form"

export type AuthMode = "sign-up" | "sign-in"

const COPY = {
  "sign-up": {
    title: "Ici, on se parle.",
    description: "Un nom, une adresse email, un mot de passe, puis un code pour confirmer l'adresse.",
    footer: { text: "Déjà un compte ?", link: "Se connecter", href: ROUTES.signIn },
  },
  "sign-in": {
    title: "Content de vous revoir",
    description: "Reprenez la conversation là où vous l'aviez laissée.",
    footer: { text: "Pas encore de compte ?", link: "Créer un compte", href: ROUTES.signUp },
  },
} as const

/** Réglages d'entrée d'Animate UI (`recipes/page.md`). */
const ENTRANCE = { fade: true, blur: { initialBlur: 2 }, slide: { offset: 16 } } as const

/**
 * Page d'inscription ou de connexion. `useSearchParams` (email pré-rempli)
 * impose une frontière `Suspense` : en attendant, la page affiche déjà son titre.
 * Session déjà ouverte : splash mobile / spinner bureau, puis redirection.
 */
export function AuthPage({ mode }: { mode: AuthMode }) {
  const { title, description, footer } = COPY[mode]

  return (
    <Suspense fallback={<AuthShell title={title} description={description} />}>
      <AuthRoute
        mode={mode}
        title={title}
        description={description}
        footer={
          <>
            {footer.text} <AuthSwitchLink href={footer.href}>{footer.link}</AuthSwitchLink>
          </>
        }
      />
    </Suspense>
  )
}

interface AuthRouteProps {
  mode: AuthMode
  title: string
  description: string
  footer: React.ReactNode
}

/** Redirige si une session existe ; sinon affiche le parcours d'auth. */
function AuthRoute({ mode, title, description, footer }: AuthRouteProps) {
  const router = useRouter()
  const next = useNextPath()
  const { data: session } = authClient.useSession()

  useEffect(() => {
    if (session) router.replace(next ?? ROUTES.home)
  }, [session, router, next])

  // Hors du cadre auth : sur mobile, le splash de lancement prend tout l'écran.
  if (session) {
    return <SessionPending label="Connexion…" />
  }

  return (
    <AuthShell title={title} description={description} footer={footer}>
      <Effect {...ENTRANCE} className="w-full">
        <AuthContent mode={mode} next={next} />
      </Effect>
    </AuthShell>
  )
}

/** La page où revenir une fois connecté (chemin interne vérifié), ou `null`. */
function useNextPath() {
  return safeNextPath(useSearchParams().get(NEXT_PARAM))
}

interface AuthContentProps {
  mode: AuthMode
  next: string | null
}

function AuthContent({ mode, next }: AuthContentProps) {
  const searchParams = useSearchParams()
  const passkey = usePasskeySignIn(mode === "sign-in")

  // Clé d'accès juste, adresse à vérifier : le code reçu par email ouvre la session.
  if (passkey.needsCode) {
    return <EmailCodeStep email={null} purpose="verify-email" next={next} onBack={passkey.dismissCode} />
  }

  return (
    <div className="flex w-full flex-col gap-5">
      {next?.startsWith(ROUTES.invite("")) && (
        <p
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-voice/20 bg-voice/8 px-3.5 py-2.5 text-left text-sm"
        >
          <HugeiconsIcon icon={UserAdd01Icon} size={18} strokeWidth={2} aria-hidden className="shrink-0 text-voice" />
          {mode === "sign-up"
            ? "Créez votre compte pour accepter l'invitation : on vous y ramène aussitôt."
            : "Connectez-vous pour accepter l'invitation : on vous y ramène aussitôt."}
        </p>
      )}
      {/* `key` : le formulaire repart de zéro en passant d'une page à l'autre. */}
      {mode === "sign-up" ? (
        <SignUpForm key={mode} initialEmail={searchParams.get("email") ?? ""} next={next} />
      ) : (
        <SignInMethods key={mode} initialEmail={searchParams.get("email") ?? ""} next={next} />
      )}
      {/* L'email d'abord, puis les autres façons d'entrer, réduites à des boutons. */}
      {mode === "sign-in" && <SignInAlternatives passkey={passkey} />}
    </div>
  )
}

/** Vers l'autre parcours (connexion ↔ inscription), sans perdre la page où revenir. */
function AuthSwitchLink({ href, children }: { href: string; children: React.ReactNode }) {
  const next = useNextPath()
  return (
    <Link href={authHref(href, { next })} className="font-medium text-foreground underline-offset-4 hover:underline">
      {children}
    </Link>
  )
}
