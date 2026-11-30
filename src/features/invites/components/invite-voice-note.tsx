"use client"

import { useEffect, useState } from "react"
import { Delete02Icon, Mic01Icon, RepeatIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { VoiceNotePlayer } from "@/features/chat/components/voice-note-player"
import { type Take, VoiceTakeRecorder } from "@/features/chat/components/voice-take-recorder"
import { uploadAttachment } from "@/features/chat/lib/attachments"
import { getErrorMessage } from "@/lib/api"
import { INVITE_VOICE_MAX_MS } from "../lib/config"
import type { InviteVoice } from "../types"

interface InviteVoiceNoteProps {
  voice: InviteVoice | null
  /** Attache (`attachmentId`) ou retire (`null`) le mot vocal ; lève une erreur en cas d'échec. */
  onChange: (attachmentId: string | null) => Promise<void>
}

/**
 * Le mot vocal d'une invitation (« Viens, on t'attend ! ») : quelques
 * secondes que l'invité entend avant d'accepter — on accepte plus volontiers
 * une voix qu'on reconnaît. On l'enregistre, on le réécoute, puis on le
 * joint ; il accompagne aussi les liens renouvelés.
 */
export function InviteVoiceNote({ voice, onChange }: InviteVoiceNoteProps) {
  const [isRecording, setIsRecording] = useState(false)
  const [take, setTake] = useState<Take | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Le vocal réécouté ne reste en mémoire que le temps de la préparation.
  useEffect(() => {
    if (take) return () => URL.revokeObjectURL(take.url)
  }, [take])

  async function save(change: () => Promise<string | null>) {
    setIsSaving(true)
    setError(null)
    try {
      await onChange(await change())
      setIsRecording(false)
      setTake(null)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : getErrorMessage(saveError))
    } finally {
      setIsSaving(false)
    }
  }

  function attach() {
    if (!take) return
    const { recording } = take
    void save(async () => {
      const attachment = await uploadAttachment(recording.file, {
        voice: { durationMs: recording.durationMs, waveform: recording.waveform },
      })
      return attachment.id
    })
  }

  function cancel() {
    setIsRecording(false)
    setTake(null)
    setError(null)
  }

  const view = isRecording ? "record" : voice ? "voice" : "empty"

  return (
    <div className="flex w-full flex-col gap-2">
      <AutoHeight>
        <Swap swapKey={view}>
          {view === "empty" && (
            <button
              type="button"
              onClick={() => setIsRecording(true)}
              className="flex w-full items-center gap-3 rounded-3xl border border-dashed p-3 text-left outline-none transition-colors hover:border-voice/50 hover:bg-voice/5 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-voice/12 text-voice">
                <HugeiconsIcon icon={Mic01Icon} size={20} strokeWidth={2} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">Ajouter un mot vocal</span>
                <span className="block text-xs text-pretty text-muted-foreground">
                  Quelques secondes, entendues avant d&apos;accepter.
                </span>
              </span>
            </button>
          )}

          {view === "voice" && voice && (
            <div className="flex flex-col gap-2 rounded-3xl border bg-card p-3">
              <p className="px-1 text-xs font-medium text-muted-foreground">Votre mot vocal</p>
              <VoiceNotePlayer note={voice} label="Votre mot vocal" />
              <div className="flex justify-end gap-1">
                <Button variant="ghost" size="sm" disabled={isSaving} onClick={() => setIsRecording(true)} className="text-muted-foreground">
                  <HugeiconsIcon icon={RepeatIcon} strokeWidth={2} data-icon="inline-start" />
                  Réenregistrer
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isSaving}
                  onClick={() => void save(() => Promise.resolve(null))}
                  className="text-muted-foreground hover:text-destructive"
                >
                  {isSaving ? <Spinner size={14} /> : <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} data-icon="inline-start" />}
                  Retirer
                </Button>
              </div>
            </div>
          )}

          {view === "record" && (
            <div className="flex flex-col gap-2">
              <VoiceTakeRecorder
                take={take}
                onTakeChange={setTake}
                disabled={isSaving}
                maxDurationMs={INVITE_VOICE_MAX_MS}
                prompt="« Viens, on t'attend ! »"
              />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" disabled={isSaving} onClick={cancel}>
                  Annuler
                </Button>
                <Button size="sm" disabled={!take || isSaving} onClick={attach}>
                  {isSaving && <Spinner size={14} />}
                  Joindre à l&apos;invitation
                </Button>
              </div>
            </div>
          )}
        </Swap>
      </AutoHeight>

      {error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
