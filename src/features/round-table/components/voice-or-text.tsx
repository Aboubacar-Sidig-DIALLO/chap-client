"use client"

/** L'erreur d'un envoi, sur place. */
export function SubmitError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
      {message}
    </p>
  )
}
