"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { AutoHeight } from "@/components/motion/auto-height"
import { Swap } from "@/components/motion/swap"
import { playSound } from "@/components/ui-sounds"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { EmojiTextField } from "@/features/chat/components/emoji-text-field"
import { VoiceTakeRecorder } from "@/features/chat/components/voice-take-recorder"
import type { ChatUser, RoundTableReply } from "@/features/chat/types"
import { useVoiceOrText } from "../hooks/use-voice-or-text"
import { ANSWER_EMOJIS, ANSWER_MAX_LENGTH, VOICE_MAX_MS } from "../lib/round-table"
import { RoundTableSheet } from "./round-table-sheet"
import { MODES, ModeSwitch, SwitchModeConfirm } from "@/features/chat/components/voice-or-text-switch"
import { SubmitError } from "./voice-or-text"

interface AnswerRoundTableSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** La question écrite, si elle l'a été. */
  question: string | null
  author: ChatUser
  isOwnQuestion: boolean
  /** Ce qu'on a le droit de faire ici : parler, écrire (au moins l'un des deux). */
  canSpeak: boolean
  canWrite: boolean
  /** Envoie la réponse ; renvoie l'erreur, ou `null`. */
  onAnswer: (reply: RoundTableReply) => Promise<string | null>
}

/**
 * Répondre au tour de table, d'un vocal (enregistrer, se réécouter,
 * reprendre) ou par écrit — l'un ou l'autre —, puis découvrir aussitôt les
 * réponses des autres.
 */
export function AnswerRoundTableSheet({
  open,
  onOpenChange,
  question,
  author,
  isOwnQuestion,
  canSpeak,
  canWrite,
  onAnswer,
}: AnswerRoundTableSheetProps) {
  return (
    <RoundTableSheet
      open={open}
      onOpenChange={onOpenChange}
      title={question ?? (isOwnQuestion ? "Votre tour de table" : `La question de ${author.name}`)}
      description="Une fois votre réponse envoyée, vous découvrez celles des autres. Une seule réponse par personne."
    >
      <AnswerForm
        canSpeak={canSpeak}
        canWrite={canWrite}
        onAnswer={async (reply) => {
          const error = await onAnswer(reply)
          if (!error) {
            playSound("success")
            onOpenChange(false)
          }
          return error
        }}
      />
    </RoundTableSheet>
  )
}

interface AnswerFormProps {
  canSpeak: boolean
  canWrite: boolean
  onAnswer: (reply: RoundTableReply) => Promise<string | null>
}

function AnswerForm({ canSpeak, canWrite, onAnswer }: AnswerFormProps) {
  // Le vocal d'abord, l'âme de l'application ; l'écrit reste à un geste.
  const draft = useVoiceOrText({ canSpeak, canWrite, preferredMode: "voice", onSubmit: onAnswer })

  return (
    <div className="flex flex-col gap-4">
      {draft.canChoose && (
        <ModeSwitch mode={draft.mode} onChange={draft.requestMode} disabled={draft.isSending} label="Votre réponse" />
      )}
      <SwitchModeConfirm
        pendingMode={draft.pendingMode}
        onConfirm={draft.confirmSwitch}
        onCancel={draft.cancelSwitch}
      />

      <AutoHeight>
        <Swap swapKey={draft.mode}>
          {draft.mode === "voice" ? (
            <VoiceTakeRecorder
              take={draft.take}
              onTakeChange={draft.setTake}
              disabled={draft.isSending}
              maxDurationMs={VOICE_MAX_MS}
              prompt="Enregistrez votre réponse"
              onRecordingChange={draft.setIsRecording}
            />
          ) : (
            <EmojiTextField
              value={draft.text}
              onChange={draft.setText}
              maxLength={ANSWER_MAX_LENGTH}
              label="Votre réponse"
              placeholder="Votre réponse…"
              disabled={draft.isSending}
              autoFocus
              quickEmojis={ANSWER_EMOJIS}
            />
          )}
        </Swap>
      </AutoHeight>

      <SubmitError message={draft.error} />

      <Button
        disabled={!draft.canSend}
        onClick={() => void draft.send()}
        className="h-11 gap-2 rounded-full bg-voice text-voice-foreground hover:bg-voice/90"
      >
        {draft.isSending ? (
          <Spinner size={16} />
        ) : (
          <HugeiconsIcon icon={MODES[draft.mode].icon} size={18} strokeWidth={2} aria-hidden />
        )}
        Envoyer et découvrir les réponses
      </Button>
    </div>
  )
}
