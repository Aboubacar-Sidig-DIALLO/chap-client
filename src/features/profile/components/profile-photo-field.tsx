"use client"

import { useEffect, useRef, useState } from "react"
import { Camera01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import type { SessionUser } from "@/features/auth/components/session-gate"
import { FormError } from "@/features/auth/components/form-error"
import { getInitials } from "@/features/chat/lib/format"
import { getErrorMessage, profilePhotoSrc } from "@/lib/api"
import { PhotoError } from "@/lib/square-photo"
import { removeProfilePhoto, uploadProfilePhoto } from "../lib/profile-photo"

const ERROR_ID = "profile-photo-error"

/**
 * Aperçu local de la photo choisie, affiché aussitôt pendant l'envoi. Une
 * fois envoyée, il reste à l'écran jusqu'à ce que la session porte la
 * nouvelle photo (`until`) : aucun retour fugace à l'ancienne.
 */
interface Preview {
  url: string
  until?: string
}

/**
 * Photo de profil, en tête de l'identité : toucher l'avatar (ou « Ajouter »)
 * ouvre le choix d'une image — galerie ou appareil photo sur mobile. Elle est
 * recadrée et allégée sur l'appareil, puis visible de ses amis aussitôt.
 */
export function ProfilePhotoField({ user }: { user: SessionUser }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<"upload" | "remove" | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState("")

  // L'aperçu local occupe de la mémoire : libéré dès qu'il n'est plus affiché.
  const previewUrl = preview?.url
  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const savedSrc = profilePhotoSrc(user.image)
  const showsPreview = preview !== null && (preview.until === undefined || user.image !== preview.until)
  const src = showsPreview ? preview.url : savedSrc
  const hasPhoto = savedSrc !== undefined
  const isBusy = pending !== null

  function choose() {
    inputRef.current?.click()
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Vidé tout de suite : choisir à nouveau la même image relance l'envoi.
    event.target.value = ""
    if (!file) return

    const url = URL.createObjectURL(file)
    setPreview({ url })
    setPending("upload")
    setError(null)
    setStatus("")
    try {
      const image = await uploadProfilePhoto(file)
      setPreview({ url, until: image })
      setStatus("Photo de profil enregistrée")
    } catch (uploadError) {
      setPreview(null)
      setError(uploadError instanceof PhotoError ? uploadError.message : getErrorMessage(uploadError))
    }
    setPending(null)
  }

  async function remove() {
    setPending("remove")
    setPreview(null)
    setError(null)
    setStatus("")
    try {
      await removeProfilePhoto()
      setStatus("Photo de profil retirée")
    } catch (removeError) {
      setError(getErrorMessage(removeError))
    }
    setPending(null)
  }

  return (
    <div className="flex flex-col gap-2 px-3 py-4 sm:px-4">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={choose}
          disabled={isBusy}
          aria-label={hasPhoto ? "Changer la photo de profil" : "Ajouter une photo de profil"}
          aria-describedby={error ? ERROR_ID : undefined}
          className="group/photo press relative shrink-0 rounded-full outline-none [--press-scale:0.96] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-progress"
        >
          <Avatar className="size-18">
            {src && <AvatarImage key={src} src={src} alt="" draggable={false} className="animate-in fade-in-0 duration-300" />}
            <AvatarFallback className="text-2xl font-semibold">{getInitials(user.name)}</AvatarFallback>
          </Avatar>
          {isBusy && (
            <span aria-hidden className="absolute inset-0 grid place-items-center rounded-full bg-background/55 backdrop-blur-[2px]">
              <Spinner size={20} />
            </span>
          )}
          <span
            aria-hidden
            className="absolute -right-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full bg-foreground text-background shadow-md ring-[3px] ring-card transition-transform duration-200 group-hover/photo:scale-110"
          >
            <HugeiconsIcon icon={Camera01Icon} size={14} strokeWidth={2} />
          </span>
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="truncate text-xs text-muted-foreground">Photo de profil · visible par vos amis</p>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="secondary" onClick={choose} disabled={isBusy} className="rounded-full px-3.5">
              {pending === "upload" ? "Envoi…" : hasPhoto ? "Changer" : "Ajouter une photo"}
            </Button>
            {hasPhoto && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void remove()}
                disabled={isBusy}
                className="rounded-full px-3.5 text-muted-foreground"
              >
                {pending === "remove" ? "Retrait…" : "Retirer"}
              </Button>
            )}
          </div>
        </div>
      </div>

      <FormError id={ERROR_ID} gap={0}>
        {error}
      </FormError>
      <span role="status" className="sr-only">
        {status}
      </span>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(event) => void handleFile(event)}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
      />
    </div>
  )
}
