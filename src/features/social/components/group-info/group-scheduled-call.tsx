"use client"

import { useId, useState } from "react"
import { Calendar04Icon, CallAdd02Icon, CallRinging02Icon } from "@hugeicons/core-free-icons"
import { Reveal } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { VoiceNotePlayer } from "@/features/chat/components/voice-note-player"
import { DateTimeFields } from "@/features/scheduled/components/date-time-fields"
import { SUGGESTION_ICONS } from "@/features/scheduled/components/schedule-picker"
import { defaultScheduleTime } from "@/features/scheduled/lib/schedule-calendar"
import {
  formatScheduledAt,
  scheduleSuggestions,
  type SuggestionId,
} from "@/features/scheduled/lib/schedule-time"
import { useNow } from "../../hooks/use-now"
import { CALL_DESCRIPTION_MAX_LENGTH, CALL_TITLE_MAX_LENGTH, CALL_VOICE_MAX_MS } from "../../lib/config"
import { canCancelScheduledCall, canStartCall } from "../../lib/group-rights"
import { CALL_WINDOW, formatCallTime, scheduledCallError } from "../../lib/scheduled-call"
import type { GroupSummary, ScheduleCallInput } from "../../types"
import { ScheduledCallTicket } from "../scheduled-call-ticket"
import { TimeNotice } from "../time-notice"
import {
  EMPTY_VOICE_OR_TEXT,
  hasVoiceToUpload,
  uploadDraftVoice,
  type VoiceOrTextDraft,
  VoiceOrTextFields,
} from "../voice-or-text-fields"
import { SettingsCard } from "./group-permissions"
import { OptionRow } from "./option-row"
import { type RunAction, ViewHeader } from "./shared"

interface GroupScheduledCallProps {
  group: GroupSummary
  currentUserId: string
  onCancel: () => Promise<void>
  /** Ouvre l'écran pour prévoir l'appel, ou le modifier. */
  onSchedule: () => void
}

/**
 * Dans la fiche : le billet de l'appel prévu, avec son sujet et son compte à
 * rebours ; ou, pour qui peut lancer un appel, de quoi en prévoir un.
 */
export function GroupScheduledCall({ group, currentUserId, onCancel, onSchedule }: GroupScheduledCallProps) {
  const canSchedule = canStartCall(group, currentUserId)
  const call = group.scheduledCall

  if (call) {
    return (
      <ScheduledCallTicket
        // Une nouvelle heure repart d'un décompte neuf.
        key={call.at}
        at={call.at}
        by={call.by}
        title={call.title}
        description={call.description}
        voice={call.voice}
        onCancel={canCancelScheduledCall(group, currentUserId) ? onCancel : undefined}
        onEdit={canSchedule ? onSchedule : undefined}
      />
    )
  }
  if (!canSchedule) return null

  return (
    <SettingsCard label="Appel prévu">
      <OptionRow
        icon={CallAdd02Icon}
        title="Prévoir un appel"
        hint="Chacun est prévenu, et ça sonne à l'heure"
        onClick={onSchedule}
      />
    </SettingsCard>
  )
}

/** Quand l'appel sonnera : un créneau en un geste, ou le jour et l'heure au calendrier. */
type When = SuggestionId | "custom"

interface ScheduleCallViewProps {
  group: GroupSummary
  run: RunAction
  error: React.ReactNode
  onSchedule: (input: ScheduleCallInput) => Promise<void>
  onBack: () => void
}

/**
 * Prévoir l'appel du groupe, ou le modifier : de quoi il s'agit (un sujet,
 * quelques mots de contexte), puis quand — les créneaux de l'envoi programmé
 * en un geste, ou n'importe quel jour au calendrier, jusqu'à un an. Les
 * membres sont prévenus aussitôt ; à l'heure, l'appel sonne chez tous.
 */
export function ScheduleCallView({ group, run, error, onSchedule, onBack }: ScheduleCallViewProps) {
  const now = new Date(useNow())
  const fieldsId = useId()
  const current = group.scheduledCall
  const suggestions = scheduleSuggestions(now)

  const [title, setTitle] = useState(current?.title ?? "")
  // Les détails, écrits ou de vive voix : un appel déjà prévu reprend les siens, dans leur mode.
  const [details, setDetails] = useState<VoiceOrTextDraft>(() =>
    current?.voice
      ? { ...EMPTY_VOICE_OR_TEXT, mode: "voice" }
      : { ...EMPTY_VOICE_OR_TEXT, text: current?.description ?? "" }
  )
  /** Le vocal part d'abord (`voice`), puis l'appel s'enregistre (`save`). */
  const [step, setStep] = useState<"voice" | "save" | null>(null)
  const isSaving = step !== null
  // Un appel déjà prévu se reprend à son heure, au calendrier ; sinon, le premier créneau.
  const [when, setWhen] = useState<When>(() => (current ? "custom" : suggestions[0].id))
  const [customDate, setCustomDate] = useState(() => (current ? new Date(current.at) : defaultScheduleTime(now)))

  const chosenDate =
    when === "custom" ? customDate : (suggestions.find((suggestion) => suggestion.id === when)?.date ?? null)
  const problem = chosenDate ? scheduledCallError(chosenDate, now) : "Choisissez quand l'appel sonnera"

  /**
   * L'heure, lue à l'envoi : « Dans 1 heure » part de l'instant où l'on
   * valide ; un créneau qui n'est plus proposé garde l'heure affichée.
   */
  function submittedDate() {
    if (when === "custom") return customDate
    return scheduleSuggestions(new Date()).find((suggestion) => suggestion.id === when)?.date ?? chosenDate
  }

  /**
   * Les détails pour l'API : le texte ; ou le vocal, envoyé ici même ; ou,
   * sans nouvel enregistrement, le vocal actuel gardé tel quel.
   */
  async function detailsInput(): Promise<Pick<ScheduleCallInput, "description" | "voiceAttachmentId" | "keepVoice">> {
    if (details.mode === "text") {
      return { description: details.text.trim() || null, voiceAttachmentId: null, keepVoice: false }
    }
    const voiceAttachmentId = await uploadDraftVoice(details)
    return { description: null, voiceAttachmentId, keepVoice: !voiceAttachmentId && current?.voice != null }
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const at = submittedDate()
    if (!at || scheduledCallError(at, new Date()) || details.isRecording) return

    const saved = await run(async () => {
      setStep(hasVoiceToUpload(details) ? "voice" : "save")
      const input = await detailsInput()
      setStep("save")
      await onSchedule({ at: at.toISOString(), title: title.trim() || null, ...input })
    })
    setStep(null)
    if (saved) onBack()
  }

  return (
    <>
      <ViewHeader
        title={current ? "Modifier l'appel prévu" : "Prévoir un appel"}
        description={current ? `Prévu ${formatCallTime(new Date(current.at), now)}` : group.name}
        onBack={onBack}
      />
      <p className="-mt-1 px-1 text-sm text-pretty text-muted-foreground">
        Les membres sont prévenus tout de suite. À l&apos;heure dite, l&apos;appel sonne chez chacun : il suffit de
        rejoindre.
      </p>
      {error}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        {/* De quoi il s'agit : ce que le rappel dira à chacun. */}
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <FieldLabel label="Sujet" />
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={CALL_TITLE_MAX_LENGTH}
              placeholder="Ex. Point de la semaine, Anniversaire de Léa…"
              autoCapitalize="sentences"
              enterKeyHint="next"
              className="h-11 px-4"
            />
          </label>
          {/* Par écrit (un ordre du jour, un lien) ou de vive voix, plus chaleureux. */}
          <VoiceOrTextFields
            draft={details}
            onChange={setDetails}
            disabled={isSaving}
            title="Détails"
            optionalLabel="facultatif"
            label="Détails de l'appel"
            text={{
              maxLength: CALL_DESCRIPTION_MAX_LENGTH,
              placeholder: "De quoi allez-vous parler ? Un ordre du jour, un lien…",
            }}
            voice={{ maxDurationMs: CALL_VOICE_MAX_MS, prompt: "Dites en quelques mots de quoi vous allez parler" }}
            currentVoice={
              current?.voice && (
                <div className="rounded-2xl border bg-card p-3">
                  <VoiceNotePlayer note={current.voice} label="Détails vocaux actuels de l'appel" />
                </div>
              )
            }
          />
        </div>

        {/* Quand : un créneau en un geste, ou le jour et l'heure au calendrier. */}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 px-1 text-sm font-medium">Quand ?</legend>
          <div role="radiogroup" aria-label="Heure de l'appel" className="divide-y overflow-hidden rounded-2xl border bg-card">
            {suggestions.map((suggestion) => (
              <OptionRow
                key={suggestion.id}
                role="radio"
                aria-checked={when === suggestion.id}
                isSelected={when === suggestion.id}
                icon={SUGGESTION_ICONS[suggestion.id]}
                title={suggestion.label}
                hint={formatScheduledAt(suggestion.date, now)}
                onClick={() => setWhen(suggestion.id)}
              />
            ))}
            <OptionRow
              role="radio"
              aria-checked={when === "custom"}
              aria-controls={`${fieldsId}-calendar`}
              isSelected={when === "custom"}
              icon={Calendar04Icon}
              title="Choisir le jour et l'heure"
              hint={when === "custom" ? formatScheduledAt(customDate, now) : "N'importe quel jour, jusqu'à un an"}
              onClick={() => setWhen("custom")}
            />
          </div>

          <Reveal show={when === "custom"} gap={8}>
            <div id={`${fieldsId}-calendar`} className="flex flex-col gap-3 rounded-2xl border bg-card p-3">
              <DateTimeFields
                value={customDate}
                onChange={setCustomDate}
                now={now}
                window={CALL_WINDOW}
                dayPicker="month"
                dayLabel="Jour de l'appel"
                timeLabel="Heure de l'appel"
                describedBy={`${fieldsId}-summary`}
              />
            </div>
          </Reveal>
        </fieldset>

        {/* Le récapitulatif : ce qui va se passer, ou ce qui ne va pas. */}
        <TimeNotice id={`${fieldsId}-summary`} tone={problem ? "problem" : "info"} icon={CallRinging02Icon}>
          {problem ??
            `${title.trim() ? `« ${title.trim()} » sonnera` : "L'appel sonnera"} chez tous ${formatScheduledAt(chosenDate ?? now, now)}.`}
        </TimeNotice>

        <Button
          type="submit"
          size="lg"
          disabled={problem !== null || isSaving || details.isRecording}
          className="h-12 text-base sm:h-11"
        >
          {isSaving ? (
            <>
              <Spinner /> {step === "voice" ? "Envoi du vocal…" : "Enregistrement…"}
            </>
          ) : current ? (
            "Enregistrer les changements"
          ) : (
            "Prévoir l'appel"
          )}
        </Button>
      </form>
    </>
  )
}

/** Le nom d'un champ facultatif, et son compteur de caractères s'il approche de la limite. */
function FieldLabel({ label, counter = null }: { label: string; counter?: string | null }) {
  return (
    <span className="flex items-baseline justify-between gap-2 px-1">
      <span className="text-sm font-medium">
        {label} <span className="font-normal text-muted-foreground">· facultatif</span>
      </span>
      {counter && <span className="text-xs text-muted-foreground tabular-nums">{counter}</span>}
    </span>
  )
}
