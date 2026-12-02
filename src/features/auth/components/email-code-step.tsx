"use client"

import { ArrowLeft01Icon, Clock01Icon, MailOpen01Icon, SecurityCheckIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { CodeInput, type CodeInputMessages } from "@/components/code-input"
import { Reveal } from "@/components/motion/reveal"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { type CodeCheck, useSignInCode } from "../hooks/use-sign-in-code"
import { SIGN_IN_CODE_LENGTH, type SignInCodePurpose } from "../lib/sign-in-code-client"
import { AuthErrorMessage } from "./auth-error"

const ERROR_ID = "sign-in-code-error"

/** Les textes du champ, en français. */
const CODE_INPUT_MESSAGES: CodeInputMessages = {
  verified: "Vérifié",
  wrong: "Ce n'est pas le bon code",
  checking: "Vérification…",
  wrongAnnouncement: "Ce n'est pas le bon code. Saisissez-le de nouveau.",
  verifiedAnnouncement: "Code vérifié, connexion en cours.",
  resendPrompt: "Rien reçu ?",
  resendIn: "Renvoyer dans",
  resendSoon: "Vous pourrez bientôt demander un nouveau code.",
  resend: "Renvoyer le code",
  resendPending: "Envoi",
  resendSuccess: "Envoyé",
  resendError: "Réessayer",
}

/**
 * Trop de codes demandés récemment (les envois sont plafonnés contre les
 * abus) : rien n'est parti, et le décompte dit quand le redemander.
 */
const HELD_BACK = "Beaucoup de codes ont été demandés récemment. Par sécurité, le vôtre pourra être envoyé à"

/** Pourquoi un code, dit en une phrase, avant l'adresse où il est parti. */
const INTRO: Record<SignInCodePurpose, string> = {
  "new-device": "Nouvel appareil : pour vérifier que c'est bien vous, un code a été envoyé à",
  "verify-email": "Confirmez votre adresse : un code a été envoyé à",
  "sign-up": "Dernière étape : confirmez votre adresse avec le code envoyé à",
  // Rien ne dit si l'adresse a un compte : la réponse est la même.
  "reset-password": "Si cette adresse a un compte, un code pour choisir un nouveau mot de passe vient d'être envoyé à",
}

/** Annonce du code juste, pour les lecteurs d'écran. */
const VERIFIED_ANNOUNCEMENT: Partial<Record<SignInCodePurpose, string>> = {
  "reset-password": "Code vérifié. Choisissez maintenant votre nouveau mot de passe.",
}

interface EmailCodeStepProps {
  /** `null` : inconnue de l'interface (connexion par clé d'accès). */
  email: string | null
  purpose: SignInCodePurpose
  /** Page où revenir une fois connecté. */
  next: string | null
  /** Retour au formulaire (autre adresse, demande expirée). */
  onBack: () => void
  /** Sous le champ (« Déjà un compte ? »…). */
  footnote?: React.ReactNode
  /** Ce que vérifie le code (par défaut : ouvrir la session). */
  check?: CodeCheck
  /** Après « Vérifié » (par défaut : la session s'ouvre, la page passe à la suite). */
  onVerified?: () => void
}

/**
 * Étape du code à 6 chiffres reçu par email. Il part dès le dernier chiffre
 * (tapé, collé ou proposé par le système) ; juste, le champ devient
 * « Vérifié » et la session s'ouvre (ou, mot de passe oublié, l'étape
 * suivante) ; faux, il tremble et se vide.
 * Demande expirée ou trop d'essais : on repart du formulaire.
 *
 * Les envois d'emails sont plafonnés (attente de plus en plus longue,
 * contre les abus) : si le code n'a pas pu partir, l'étape le dit
 * franchement, et le décompte vient du serveur.
 */
export function EmailCodeStep({ email, purpose, next, onBack, footnote, check, onVerified }: EmailCodeStepProps) {
  const code = useSignInCode({ check, onVerified })
  const messages = { ...CODE_INPUT_MESSAGES, verifiedAnnouncement: VERIFIED_ANNOUNCEMENT[purpose] ?? CODE_INPUT_MESSAGES.verifiedAnnouncement }

  return (
    <div className="flex w-full flex-col gap-5 text-left">
      <div className="flex gap-3 rounded-2xl bg-muted px-3.5 py-3 text-sm">
        <HugeiconsIcon
          icon={purpose === "new-device" ? SecurityCheckIcon : MailOpen01Icon}
          size={20}
          strokeWidth={2}
          aria-hidden
          className="mt-px shrink-0 text-voice"
        />
        <p className="text-pretty text-muted-foreground">
          {code.delivery && !code.delivery.isSent ? HELD_BACK : INTRO[purpose]}{" "}
          {email ? (
            <strong className="font-medium break-all text-foreground">{email}</strong>
          ) : (
            "l'adresse de votre compte"
          )}
          {code.delivery && !code.delivery.isSent ? ", à la fin du décompte." : "."}
        </p>
      </div>

      <Swap swapKey={code.isOver ? "over" : code.delivery ? "input" : "loading"}>
        {code.isOver ? (
          <Button type="button" size="lg" onClick={onBack} className="h-12 w-full text-base sm:h-11">
            {purpose === "reset-password" ? "Recommencer" : "Se reconnecter"}
          </Button>
        ) : !code.delivery ? (
          <div role="status" className="flex h-[92px] items-center justify-center text-muted-foreground">
            <Spinner size={18} />
            <span className="sr-only">Préparation du code…</span>
          </div>
        ) : (
          <CodeInput
            // Refus d'envoi : le champ repart avec l'attente imposée par le serveur.
            key={code.round}
            autoFocus
            length={SIGN_IN_CODE_LENGTH}
            groups={[3, 3]}
            align="center"
            label="Code à 6 chiffres, valable 10 minutes"
            messages={messages}
            resendAfter={code.delivery.resendIn}
            onComplete={code.verify}
            onResend={code.resend}
          />
        )}
      </Swap>

      <Reveal show={code.isThrottled} gap={20}>
        <p role="status" className="flex gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm text-pretty text-muted-foreground">
          <HugeiconsIcon icon={Clock01Icon} size={18} strokeWidth={2} aria-hidden className="mt-px shrink-0" />
          Par sécurité, les envois de codes sont espacés. Le dernier code reçu reste valable ; un nouveau pourra
          partir à la fin du décompte.
        </p>
      </Reveal>

      <AuthErrorMessage id={ERROR_ID} error={code.message} email={email ?? ""} next={next} />

      {!code.isOver && (
        <>
          <p className="text-center text-xs text-balance text-muted-foreground">
            Rien dans la boîte de réception ? Regardez dans les courriers indésirables.
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={onBack} className="self-center">
            <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} data-icon="inline-start" />
            {email ? "Modifier l'adresse" : "Retour"}
          </Button>
        </>
      )}

      {footnote && <p className="text-center text-sm text-muted-foreground">{footnote}</p>}
    </div>
  )
}
