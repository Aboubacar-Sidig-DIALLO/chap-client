"use client"

import { useId, useState } from "react"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { authClient } from "@/lib/auth-client"
import { useReviewBeforeSend } from "../hooks/use-review-before-send"

/**
 * Réglage « Toujours réécouter avant d'envoyer », sur la page de profil.
 * L'interrupteur bascule aussitôt (sans attendre le serveur), et revient en
 * arrière si l'enregistrement échoue. Le réglage suit le compte : il vaut
 * sur tous les appareils.
 */
export function VoiceSettings() {
  const stored = useReviewBeforeSend()
  /** Le choix en cours d'enregistrement, affiché d'avance ; `null` : rien en attente. */
  const [pending, setPending] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const labelId = useId()
  const descriptionId = useId()

  // La session a rattrapé le choix : il n'y a plus rien à anticiper.
  if (pending !== null && pending === stored) setPending(null)

  async function toggle(checked: boolean) {
    setPending(checked)
    setError(null)
    const { error: saveError } = await authClient.updateUser({ reviewBeforeSend: checked })
    if (saveError) {
      setPending(null)
      setError("Le réglage n'a pas pu être enregistré. Réessayez.")
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-4 rounded-3xl border bg-card p-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p id={labelId} className="text-sm font-medium">
            Toujours réécouter avant d&apos;envoyer
          </p>
          <p id={descriptionId} className="text-sm text-pretty text-muted-foreground">
            En mains libres, toucher l&apos;orbe arrête l&apos;enregistrement pour vous réécouter, puis envoyer ou
            recommencer. Maintenir puis relâcher envoie toujours directement.
          </p>
        </div>
        <div className="flex h-6 items-center gap-2">
          {pending !== null && <Spinner size={14} className="text-muted-foreground" />}
          <Switch
            checked={pending ?? stored}
            disabled={pending !== null}
            onCheckedChange={(checked) => void toggle(checked)}
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
