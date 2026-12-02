"use client"

import { useId, useState } from "react"
import { Calendar04Icon, CallAdd02Icon, CallRinging02Icon } from "@hugeicons/core-free-icons"
import { Reveal } from "@/components/motion/reveal"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { DateTimeFields } from "@/features/scheduled/components/date-time-fields"
import { SUGGESTION_ICONS } from "@/features/scheduled/components/schedule-picker"
import { defaultScheduleTime } from "@/features/scheduled/lib/schedule-calendar"
import {
  formatScheduledAt,
  scheduleSuggestions,
  type SuggestionId,
} from "@/features/scheduled/lib/schedule-time"
import { useNow } from "../../hooks/use-now"
import { CALL_DESCRIPTION_MAX_LENGTH, CALL_TITLE_MAX_LENGTH } from "../../lib/config"
import { canCancelScheduledCall, canStartCall } from "../../lib/group-rights"
import { CALL_WINDOW, formatCallTime, scheduledCallError } from "../../lib/scheduled-call"
import type { GroupSummary, ScheduleCallInput } from "../../types"
import { ScheduledCallTicket } from "../scheduled-call-ticket"
import { TimeNotice } from "../time-notice"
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

/** Le compteur de caractères n'apparaît qu'à l'approche de la limite. */
const COUNTER_THRESHOLD = 0.8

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
  const [description, setDescription] = useState(current?.description ?? "")
  // Un appel déjà prévu se reprend à son heure, au calendrier ; sinon, le premier créneau.
  const [when, setWhen] = useState<When>(() => (current ? "custom" : suggestions[0].id))
  const [customDate, setCustomDate] = useState(() => (current ? new Date(current.at) : defaultScheduleTime(now)))
  const [isSaving, setIsSaving] = useState(false)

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

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const at = submittedDate()
    if (!at || scheduledCallError(at, new Date())) return

    setIsSaving(true)
    const saved = await run(() =>
      onSchedule({ at: at.toISOString(), title: title.trim() || null, description: description.trim() || null })
    )
    setIsSaving(false)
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
          <label className="flex flex-col gap-1.5">
            <FieldLabel
              label="Détails"
              counter={
                description.length >= CALL_DESCRIPTION_MAX_LENGTH * COUNTER_THRESHOLD
                  ? `${description.length}/${CALL_DESCRIPTION_MAX_LENGTH}`
                  : null
              }
            />
            <Textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={CALL_DESCRIPTION_MAX_LENGTH}
              rows={3}
              placeholder="De quoi allez-vous parler ? Un ordre du jour, un lien…"
              autoCapitalize="sentences"
              className="min-h-20 resize-none px-4 py-3"
            />
          </label>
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

        <Button type="submit" size="lg" disabled={problem !== null || isSaving} className="h-12 text-base sm:h-11">
          {isSaving ? (
            <>
              <Spinner /> Enregistrement…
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
