"use client"

import { Swap } from "@/components/motion/swap"
import { Button } from "@/components/ui/button"
import { useRoundTableActions } from "@/features/chat/components/message-actions"
import { MessageAttachments } from "@/features/chat/components/message-attachments"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { Waveform } from "@/features/chat/components/waveform"
import type { ChatMessage, RoundTable, RoundTableAnswer } from "@/features/chat/types"
import { LockIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useState } from "react"
import { hasAnswered, ROUND_TABLE_ICON, sealedHint } from "../lib/round-table"
import { AnswerRoundTableSheet } from "./answer-round-table"
import { RoundTableAnswers } from "./round-table-answers"

/** Au-delà, les avatars de ceux qui ont répondu se résument en « +3 ». */
const MAX_AVATARS = 4

interface RoundTableCardProps {
  message: ChatMessage & { roundTable: RoundTable }
  isOwn: boolean
  currentUserId: string
}

/**
 * Un tour de table dans la conversation : la question (écrite et dite), puis
 * les réponses. Tant qu'on n'a pas répondu, elles restent scellées — on voit
 * seulement qui a répondu, de quoi donner envie ; une fois sa réponse
 * envoyée, elles se découvrent et s'écoutent. Comme tout message, la carte
 * disparaît une heure après avoir été vue.
 */
export function RoundTableCard({ message, isOwn, currentUserId }: RoundTableCardProps) {
  const { roundTable } = message
  const isOpen = hasAnswered(roundTable, currentUserId)

  return (
    <section
      aria-label={`Tour de table de ${isOwn ? "vous" : message.author.name}`}
      className="flex w-[min(22rem,85cqw)] flex-col gap-3 rounded-3xl border bg-card p-3.5 shadow-xs ring-1 ring-voice/15 ring-inset"
    >
      <header className="flex items-center gap-2.5">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-xl bg-voice/12 text-voice">
          <HugeiconsIcon icon={ROUND_TABLE_ICON} size={17} strokeWidth={2} />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="text-xs font-semibold tracking-wide text-voice uppercase">Tour de table</p>
          <p className="truncate text-xs text-muted-foreground">
            {isOwn ? "Votre question au groupe" : `${message.author.name} demande au groupe`}
          </p>
        </div>
      </header>

      {roundTable.question && (
        <p className="text-[17px] leading-snug font-semibold text-balance wrap-break-word">{roundTable.question}</p>
      )}

      {/* La question dite à voix haute : un vocal comme les autres (écoute, vitesse, réactions). */}
      {message.attachments.length > 0 && <MessageAttachments message={message} isOwn={isOwn} />}

      {/* Scellées, puis découvertes : la carte se transforme sur place. */}
      <Swap swapKey={isOpen ? "open" : "sealed"}>
        {isOpen ? (
          <RoundTableAnswers answers={roundTable.answers} currentUserId={currentUserId} />
        ) : (
          <SealedAnswers message={message} isOwn={isOwn} />
        )}
      </Swap>
    </section>
  )
}

/** Avant d'avoir répondu : qui l'a déjà fait, des ondes floutées, et de quoi répondre. */
function SealedAnswers({ message, isOwn }: { message: ChatMessage & { roundTable: RoundTable }; isOwn: boolean }) {
  const actions = useRoundTableActions()
  const [isAnswering, setIsAnswering] = useState(false)
  const { answers, question } = message.roundTable
  // On répond d'un vocal ou par écrit : il suffit de pouvoir l'un des deux.
  const canSpeak = actions?.voiceRestriction === null
  const canWrite = actions?.writeRestriction === null
  // Pas encore confirmé par le serveur : on ne répond qu'à un tour de table bien parti.
  const canAnswer = (canSpeak || canWrite) && message.status === "sent"
  const restriction = canSpeak || canWrite ? undefined : (actions?.voiceRestriction ?? undefined)

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-muted/50 p-3">
      {answers.length > 0 && <AnsweredBy answers={answers} />}
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <HugeiconsIcon icon={LockIcon} size={14} strokeWidth={2} aria-hidden className="shrink-0" />
        {sealedHint(answers.length)}
      </p>
      <span title={restriction} className="flex">
        <Button
          disabled={!canAnswer}
          onClick={() => setIsAnswering(true)}
          className="h-11 flex-1 gap-2 rounded-full bg-voice text-voice-foreground hover:bg-voice/90"
        >
          {isOwn ? "Répondre à votre question" : "Répondre"}
        </Button>
      </span>
      {actions && (
        <AnswerRoundTableSheet
          open={isAnswering}
          onOpenChange={setIsAnswering}
          question={question}
          author={message.author}
          isOwnQuestion={isOwn}
          canSpeak={canSpeak}
          canWrite={canWrite}
          onAnswer={(reply) => actions.answer(message.id, reply)}
        />
      )}
    </div>
  )
}

/**
 * Qui a répondu (avatars), et l'allure de la dernière réponse — floutée : on
 * devine un vocal ou quelques lignes, sans rien entendre ni lire.
 */
function AnsweredBy({ answers }: { answers: RoundTableAnswer[] }) {
  const latest = answers[answers.length - 1]
  const shown = answers.slice(0, MAX_AVATARS)
  const hidden = answers.length - shown.length
  const names = answers.map((answer) => answer.user.name).join(", ")

  return (
    <div className="flex items-center gap-3">
      <div className="flex shrink-0 -space-x-2" title={`Ont répondu : ${names}`}>
        {shown.map((answer) => (
          <UserAvatar key={answer.user.id} user={answer.user} size="sm" className="ring-2 ring-card" />
        ))}
        {hidden > 0 && (
          <span className="z-10 grid size-6 place-items-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground ring-2 ring-card">
            +{hidden}
          </span>
        )}
        <span className="sr-only">Ont répondu : {names}</span>
      </div>
      <div aria-hidden className="min-w-0 flex-1 blur-[2.5px] motion-safe:animate-pulse">
        {latest.kind === "voice" ? (
          <Waveform levels={latest.waveform ?? []} className="h-6 text-voice/40" />
        ) : (
          <div className="flex flex-col gap-1.5">
            <span className="h-2 w-full rounded-full bg-voice/30" />
            <span className="h-2 w-2/3 rounded-full bg-voice/30" />
          </div>
        )}
      </div>
    </div>
  )
}
