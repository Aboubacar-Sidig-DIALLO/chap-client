"use client"

import { VoiceNotePlayer } from "@/features/chat/components/voice-note-player"
import type { GroupVoiceDescription } from "../types"

interface FriendNoteProps {
  name: string
  message: string | null
  voice: GroupVoiceDescription | null
  /** `true` : c'est le mot qu'on a envoyé. */
  mine: boolean
}

/**
 * Le mot joint à une demande d'ami : une ligne entre guillemets, ou le vocal
 * à écouter. Rien s'il n'y en a pas.
 */
export function FriendNote({ name, message, voice, mine }: FriendNoteProps) {
  if (!message && !voice) return null

  return (
    <div className="mt-2.5 rounded-2xl bg-muted/70 px-3 py-2.5">
      <p className="mb-1 text-xs text-muted-foreground">{mine ? "Votre mot" : `Mot de ${name}`}</p>
      {message ? (
        <p className="text-sm text-pretty">« {message} »</p>
      ) : (
        voice && (
          <VoiceNotePlayer
            note={voice}
            label={mine ? "Votre message vocal" : `Message vocal de ${name}`}
          />
        )
      )}
    </div>
  )
}
