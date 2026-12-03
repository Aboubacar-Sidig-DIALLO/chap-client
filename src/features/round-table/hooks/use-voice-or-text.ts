"use client"

import { useState } from "react"
import type { VoiceOrTextMode } from "@/features/chat/components/voice-or-text-switch"
import type { RoundTableReply } from "@/features/chat/types"
import { useVoiceSubmission } from "./use-voice-submission"

/** Une question ou une réponse de tour de table : dite, ou écrite — l'une ou l'autre. */
export type ReplyMode = VoiceOrTextMode

interface UseVoiceOrTextOptions {
  /** Ce qu'on a le droit de faire ici : parler, écrire (au moins l'un des deux). */
  canSpeak: boolean
  canWrite: boolean
  /** Le mode proposé d'abord, s'il est permis. */
  preferredMode: ReplyMode
  /** Envoie le vocal (déjà envoyé au serveur) ou le texte ; renvoie l'erreur à afficher, ou `null`. */
  onSubmit: (reply: RoundTableReply) => Promise<string | null> | string | null
}

/**
 * Un seul brouillon à la fois, vocal ou écrit, et ce qu'il faut pour
 * l'envoyer. Changer de mode avec un brouillon commencé (vocal enregistré ou
 * en cours, texte saisi) demande d'abord confirmation (`pendingMode`) : le
 * brouillon quitté est alors abandonné.
 */
export function useVoiceOrText({ canSpeak, canWrite, preferredMode, onSubmit }: UseVoiceOrTextOptions) {
  const [mode, setMode] = useState<ReplyMode>(
    preferredMode === "voice" ? (canSpeak ? "voice" : "text") : canWrite ? "text" : "voice"
  )
  const [text, setText] = useState("")
  const [textError, setTextError] = useState<string | null>(null)
  const [isSendingText, setIsSendingText] = useState(false)
  /** Le micro est ouvert : un vocal se prépare, même sans prise encore. */
  const [isRecording, setIsRecording] = useState(false)
  /** Le mode demandé, en attente de confirmation. */
  const [pendingMode, setPendingMode] = useState<ReplyMode | null>(null)
  const voice = useVoiceSubmission((attachment) => onSubmit({ attachment }))

  const trimmed = text.trim()
  const isSending = voice.isSending || isSendingText
  const hasDraft = mode === "voice" ? voice.take !== null || isRecording : trimmed !== ""
  const canSend = !isSending && (mode === "voice" ? voice.take !== null : trimmed !== "")

  /** Change de mode ; avec un brouillon commencé, on demande d'abord s'il faut l'abandonner. */
  function requestMode(next: ReplyMode) {
    if (next === mode) return
    if (hasDraft) setPendingMode(next)
    else switchTo(next)
  }

  /** Passe à `next`, en abandonnant le brouillon du mode quitté (le micro se referme avec lui). */
  function switchTo(next: ReplyMode) {
    if (mode === "voice") {
      voice.setTake(null)
      setIsRecording(false)
    } else {
      setText("")
      setTextError(null)
    }
    setPendingMode(null)
    setMode(next)
  }

  async function send() {
    if (!canSend) return
    if (mode === "voice") {
      await voice.submit()
      return
    }
    setIsSendingText(true)
    setTextError(await onSubmit({ text: trimmed }))
    setIsSendingText(false)
  }

  return {
    mode,
    /** Les deux modes sont permis : on peut choisir. */
    canChoose: canSpeak && canWrite,
    requestMode,
    /** Le mode demandé, en attente de confirmation ; `null` sinon. */
    pendingMode,
    confirmSwitch: () => pendingMode && switchTo(pendingMode),
    cancelSwitch: () => setPendingMode(null),
    text,
    setText: (next: string) => {
      setTextError(null)
      setText(next)
    },
    /** De quoi brancher `VoiceTakeRecorder`. */
    take: voice.take,
    setTake: voice.setTake,
    setIsRecording,
    isSending,
    canSend,
    error: mode === "voice" ? voice.error : textError,
    send,
  }
}
