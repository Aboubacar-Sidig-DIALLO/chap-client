"use client"

import { ArrowLeft01Icon, MailOpen01Icon, SecurityCheckIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { CodeInput, type CodeInputMessages } from "@/components/code-input"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { useSignInCode } from "../hooks/use-sign-in-code"
import {
  SIGN_IN_CODE_LENGTH,
  SIGN_IN_CODE_RESEND_SECONDS,
  type SignInCodePurpose,
} from "../lib/sign-in-code-client"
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
  resendIn: "Renvoyer dans 0:",
  resendSoon: "Vous pourrez bientôt demander un nouveau code.",
  resend: "Renvoyer le code",
  resendPending: "Envoi",
  resendSuccess: "Envoyé",
  resendError: "Réessayer",
}

/** Pourquoi un code, dit en une phrase, avant l'adresse où il est parti. */
const INTRO: Record<SignInCodePurpose, string> = {
  "new-device": "Nouvel appareil : pour vérifier que c'est bien vous, un code a été envoyé à",
  "verify-email": "Confirmez votre adresse : un code a été envoyé à",
  "sign-up": "Dernière étape : confirmez votre adresse avec le code envoyé à",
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
}

/**
 * Étape du code à 6 chiffres reçu par email. Il part dès le dernier chiffre
 * (tapé, collé ou proposé par le système) ; juste, le champ devient
 * « Vérifié » et la session s'ouvre ; faux, il tremble et se vide.
 * Demande expirée ou trop d'essais : on repart du formulaire.
 */
export function EmailCodeStep({ email, purpose, next, onBack, footnote }: EmailCodeStepProps) {
  const code = useSignInCode()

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
          {INTRO[purpose]}{" "}
          {email ? (
            <strong className="font-medium break-all text-foreground">{email}</strong>
          ) : (
            "l'adresse de votre compte"
          )}
          .
        </p>
      </div>

      <Swap swapKey={code.isOver ? "over" : "input"}>
        {code.isOver ? (
          <Button type="button" size="lg" onClick={onBack} className="h-12 w-full text-base sm:h-11">
            Se reconnecter
          </Button>
        ) : (
          <CodeInput
            autoFocus
            length={SIGN_IN_CODE_LENGTH}
            groups={[3, 3]}
            align="center"
            label="Code à 6 chiffres, valable 10 minutes"
            messages={CODE_INPUT_MESSAGES}
            resendAfter={SIGN_IN_CODE_RESEND_SECONDS}
            onComplete={code.verify}
            onResend={code.resend}
          />
        )}
      </Swap>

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
