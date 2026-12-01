"use client"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

interface AuthSubmitButtonProps {
  isPending: boolean
  isDisabled: boolean
  label: string
  pendingLabel: string
}

/** Bouton d'envoi : il reste en attente jusqu'à la redirection qui suit le succès. */
export function AuthSubmitButton({ isPending, isDisabled, label, pendingLabel }: AuthSubmitButtonProps) {
  return (
    <Button type="submit" size="lg" disabled={isDisabled || isPending} className="mt-1 h-12 text-base sm:h-11">
      {isPending ? (
        <>
          <Spinner /> {pendingLabel}
        </>
      ) : (
        label
      )}
    </Button>
  )
}
