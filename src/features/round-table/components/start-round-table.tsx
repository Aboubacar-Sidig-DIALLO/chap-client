"use client"

import { useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { HorizontalScroll } from "@/components/horizontal-scroll"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { EmojiTextField } from "@/features/chat/components/emoji-text-field"
import { VoiceTakeRecorder } from "@/features/chat/components/voice-take-recorder"
import type { Attachment } from "@/features/chat/types"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { cn } from "@/lib/utils"
import { useVoiceOrText } from "../hooks/use-voice-or-text"
import { QUESTION_MAX_LENGTH, ROUND_TABLE_ICON, SUGGESTED_QUESTIONS, VOICE_MAX_MS } from "../lib/round-table"
import { RoundTableSheet } from "./round-table-sheet"
import { ModeSwitch, SwitchModeConfirm } from "@/features/chat/components/voice-or-text-switch"
import { SubmitError } from "./voice-or-text"

/** La question à poser : dite (un vocal déjà envoyé) ou écrite — l'une ou l'autre. */
export type StartRoundTable = (question: { attachment: Attachment } | { text: string }) => void

interface StartRoundTableProps {
  onStart: StartRoundTable
  /** Pourquoi vous ne pouvez pas envoyer de vocal ici ; la question ne se pose alors que par écrit. */
  voiceRestriction: string | null
  /** Pourquoi vous ne pouvez pas écrire ici ; la question ne se pose alors qu'à voix haute. */
  writeRestriction: string | null
  disabled?: boolean
}

/**
 * Dans l'en-tête d'un groupe : lancer un tour de table. Masqué en mode
 * simplifié (on y répond, on ne le lance pas : une option de moins).
 */
export function StartRoundTableButton({
  onStart,
  voiceRestriction,
  writeRestriction,
  disabled = false,
}: StartRoundTableProps) {
  const [open, setOpen] = useState(false)
  const isSimple = useSimpleMode()
  if (isSimple) return null

  // Ni parler ni écrire : impossible de poser une question, ni d'y répondre.
  const restriction = voiceRestriction !== null && writeRestriction !== null ? voiceRestriction : null
  const label = restriction ? `Tour de table : ${restriction}` : "Lancer un tour de table"
  return (
    <>
      <span title={restriction ?? "Poser une question au groupe"} className="inline-flex">
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          disabled={disabled || restriction !== null}
          onClick={() => setOpen(true)}
          className="size-10 text-muted-foreground hover:text-voice sm:size-9"
        >
          <HugeiconsIcon icon={ROUND_TABLE_ICON} size={20} strokeWidth={2} />
        </Button>
      </span>
      <RoundTableSheet
        open={open}
        onOpenChange={setOpen}
        title="Tour de table"
        description="Posez une question au groupe. Chacun y répond, et ne découvre les réponses des autres qu'après avoir répondu. Tout disparaît une heure après avoir été vu."
      >
        <StartRoundTableForm
          canWrite={writeRestriction === null}
          canSpeak={voiceRestriction === null}
          onStart={(question) => {
            onStart(question)
            setOpen(false)
          }}
        />
      </RoundTableSheet>
    </>
  )
}

interface StartRoundTableFormProps {
  onStart: StartRoundTable
  canWrite: boolean
  canSpeak: boolean
}

/**
 * La question, écrite ou dite — l'une ou l'autre. Écrite d'abord : une
 * suggestion d'un geste, et c'est parti.
 */
function StartRoundTableForm({ onStart, canWrite, canSpeak }: StartRoundTableFormProps) {
  const draft = useVoiceOrText({
    canSpeak,
    canWrite,
    preferredMode: "text",
    onSubmit: (question) => {
      onStart(question)
      return null
    },
  })

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void draft.send()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {draft.canChoose && (
        <ModeSwitch mode={draft.mode} onChange={draft.requestMode} disabled={draft.isSending} label="Votre question" />
      )}
      <SwitchModeConfirm
        pendingMode={draft.pendingMode}
        onConfirm={draft.confirmSwitch}
        onCancel={draft.cancelSwitch}
      />

      <AutoHeight>
        <Swap swapKey={draft.mode}>
          {draft.mode === "text" ? (
            <div className="flex flex-col gap-2">
              <EmojiTextField
                value={draft.text}
                onChange={draft.setText}
                maxLength={QUESTION_MAX_LENGTH}
                label="Votre question"
                placeholder={SUGGESTED_QUESTIONS[0]}
                disabled={draft.isSending}
                autoFocus
                singleLine
              />
              {/* L'inspiration d'un geste : la suggestion remplit le champ, qu'on peut retoucher.
                  Une rangée qui défile au doigt, au pavé tactile, à la molette ou aux flèches. */}
              <HorizontalScroll label="Suggestions de questions" className="-mx-1 gap-1.5 px-1 py-0.5">
                {SUGGESTED_QUESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={draft.isSending}
                    onClick={() => draft.setText(suggestion)}
                    className={cn(
                      "press shrink-0 rounded-full border px-3 py-1.5 text-xs whitespace-nowrap transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      draft.text === suggestion && "border-voice/40 bg-voice/10 text-voice"
                    )}
                  >
                    {suggestion}
                  </button>
                ))}
              </HorizontalScroll>
            </div>
          ) : (
            <VoiceTakeRecorder
              take={draft.take}
              onTakeChange={draft.setTake}
              disabled={draft.isSending}
              maxDurationMs={VOICE_MAX_MS}
              prompt="Posez votre question à voix haute"
              onRecordingChange={draft.setIsRecording}
            />
          )}
        </Swap>
      </AutoHeight>

      <SubmitError message={draft.error} />

      <div className="flex flex-col gap-2">
        <Button type="submit" disabled={!draft.canSend} className="h-11 gap-2 rounded-full">
          {draft.isSending ? (
            <Spinner size={16} />
          ) : (
            <HugeiconsIcon icon={ROUND_TABLE_ICON} size={18} strokeWidth={2} aria-hidden />
          )}
          Lancer le tour de table
        </Button>
        <p className="text-center text-xs text-muted-foreground">Chacun répond d&apos;un vocal ou par écrit</p>
      </div>
    </form>
  )
}
