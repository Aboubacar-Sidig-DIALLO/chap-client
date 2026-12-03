import { BubbleChatQuestionIcon } from "@hugeicons/core-free-icons"
import type { ChatMessage, RoundTable } from "@/features/chat/types"

/**
 * Tour de table vocal (groupes) : une question posée au groupe (écrite ou
 * dite), à laquelle chacun répond d'un vocal ou par écrit. On ne
 * découvre les réponses des autres qu'après avoir répondu soi-même — l'auteur
 * de la question compris. Le serveur ne livre leur contenu qu'à ce moment-là
 * (`sse/src/chat/round-table.ts`).
 */

/** Le symbole du tour de table, partout où il paraît : une bulle et son point d'interrogation. */
export const ROUND_TABLE_ICON = BubbleChatQuestionIcon

/** Une question écrite tient en une ligne — comme côté serveur. */
export const QUESTION_MAX_LENGTH = 120

/**
 * Un vocal de tour de table (question ou réponse) tient en 2 minutes — comme
 * côté serveur : on fait le tour de tout le monde, chacun garde le rythme.
 */
export const VOICE_MAX_MS = 2 * 60 * 1000

/** Une réponse écrite tient en quelques phrases — comme côté serveur. */
export const ANSWER_MAX_LENGTH = 500

/** Les emojis d'une réponse, à un toucher : rire, joie, fierté, tendresse. Le reste est dans le panneau. */
export const ANSWER_EMOJIS = ["😂", "🥳", "❤️", "🔥", "😍", "🙌", "😅", "✨"]

/** De quoi lancer la conversation d'un geste, si l'inspiration manque. */
export const SUGGESTED_QUESTIONS = [
  "Ta meilleure nouvelle de la semaine ?",
  "Qu'est-ce qui t'a fait rire récemment ?",
  "Ton plan pour ce week-end ?",
  "Une chose dont tu es fier·e ce mois-ci ?",
  "Ta découverte du moment (série, livre, resto…) ?",
]

/** Un message qui est un tour de table. */
export function isRoundTable(message: ChatMessage): message is ChatMessage & { roundTable: RoundTable } {
  return message.roundTable !== undefined
}

export function hasAnswered(roundTable: RoundTable, userId: string) {
  return roundTable.answers.some((answer) => answer.user.id === userId)
}

/** « 1 réponse », « 3 réponses ». */
export function formatAnswerCount(count: number) {
  return `${count} réponse${count > 1 ? "s" : ""}`
}

/** Ce que voit qui n'a pas encore répondu : de quoi donner envie, sans rien dévoiler. */
export function sealedHint(count: number) {
  if (count === 0) return "Soyez le premier à répondre"
  return count === 1
    ? "1 réponse vous attend · répondez pour la découvrir"
    : `${count} réponses vous attendent · répondez pour les découvrir`
}
