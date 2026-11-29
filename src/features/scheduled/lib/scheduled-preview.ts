import { describeContent, type QuotePreview } from "@/features/chat/lib/replies"
import { summarizeViewOnce, toViewOnceItem } from "@/features/chat/lib/view-once"
import type { ScheduledMessage } from "../types"

/** Une ligne pour reconnaître un message programmé : son texte, ou ce qu'il contient. */
export function describeScheduled({ content, attachments, viewOnce }: ScheduledMessage): QuotePreview {
  if (!viewOnce) return describeContent(content, attachments)
  const { title } = summarizeViewOnce(attachments.map(toViewOnceItem))
  return { kind: "view-once", text: `${title} · vue unique` }
}
