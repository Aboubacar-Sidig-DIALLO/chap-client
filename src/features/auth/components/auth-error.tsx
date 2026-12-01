"use client"

import Link from "next/link"
import { type FormIssue, getFormIssueMessage } from "../lib/errors"
import { authHref, ROUTES } from "../lib/routes"
import { FormError } from "./form-error"

/** Lien proposé avec l'erreur, quand l'autre parcours est la bonne porte. */
const ERROR_ACTIONS: Record<string, { label: string; route: string }> = {
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: { label: "Se connecter", route: ROUTES.signIn },
}

interface AuthErrorMessageProps {
  id: string
  error: FormIssue | null
  /** Adresse saisie, reprise par le lien vers l'autre parcours. */
  email: string
  next: string | null
}

/** Erreur d'un formulaire d'authentification, traduite, avec son lien éventuel. */
export function AuthErrorMessage({ id, error, email, next }: AuthErrorMessageProps) {
  const code = error && "code" in error ? error.code : undefined
  const action = code ? ERROR_ACTIONS[code] : undefined

  return (
    <FormError id={id}>
      {error && (
        <>
          {getFormIssueMessage(error)}
          {action && (
            <>
              {" "}
              <Link
                href={authHref(action.route, { email, next })}
                className="font-medium text-foreground underline underline-offset-4"
              >
                {action.label}
              </Link>
            </>
          )}
        </>
      )}
    </FormError>
  )
}
