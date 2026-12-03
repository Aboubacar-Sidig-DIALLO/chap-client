"use client"

import { useState } from "react"
import { Notification01Icon } from "@hugeicons/core-free-icons"
import { useNow } from "../../hooks/use-now"
import { describeChoice, describeMute, isMuted, MUTE_CHOICES } from "../../lib/group-mute"
import type { GroupSummary, MuteDuration } from "../../types"
import { MUTE_DURATION_ICONS, MUTED_ICON } from "../mute-icons"
import { SettingLinkRow, SettingsCard } from "./group-permissions"
import { OptionRow } from "./option-row"
import { type RunAction, ViewHeader } from "./shared"

/** Les notifications du groupe, pour vous : leur état d'un coup d'œil ; la ligne ouvre leur écran. */
export function GroupMuteRow({ group, onClick }: { group: GroupSummary; onClick: () => void }) {
  const now = useNow()
  const muted = isMuted(group.mute, now)

  return (
    <SettingsCard label="Vos notifications">
      <SettingLinkRow
        icon={muted ? MUTED_ICON : Notification01Icon}
        label="Notifications"
        hint={describeMute(group.mute, new Date(now))}
        tone={muted ? "voice" : "default"}
        onClick={onClick}
      />
    </SettingsCard>
  )
}

interface GroupMuteViewProps {
  group: GroupSummary
  run: RunAction
  error: React.ReactNode
  onChange: (duration: MuteDuration | null) => Promise<void>
  onBack: () => void
}

/**
 * Couper les notifications d'un groupe bavard, pour soi seul : 8 heures,
 * 1 semaine ou toujours, d'un geste. Les messages arrivent toujours, en
 * silence ; une mention passe quand même. On les réactive de même.
 */
export function GroupMuteView({ group, run, error, onChange, onBack }: GroupMuteViewProps) {
  const now = new Date(useNow())
  const [isSaving, setIsSaving] = useState(false)
  const muted = isMuted(group.mute, now.getTime())

  async function save(duration: MuteDuration | null) {
    setIsSaving(true)
    const saved = await run(() => onChange(duration))
    setIsSaving(false)
    if (saved) onBack()
  }

  return (
    <>
      <ViewHeader title="Notifications" description={describeMute(group.mute, now)} onBack={onBack} />
      <p className="px-1 text-sm text-pretty text-muted-foreground">
        Les messages de « {group.name} » arrivent toujours, mais sans son, sans notification ni sonnerie d&apos;appel.
        Si l&apos;on vous mentionne ou vous invite à un appel, vous êtes prévenu quand même. Vous seul le savez.
      </p>
      {error}

      <SettingsCard label={muted ? "Changer la durée" : "Couper les notifications"}>
        {MUTE_CHOICES.map((choice) => (
          <OptionRow
            key={choice.id}
            icon={MUTE_DURATION_ICONS[choice.id]}
            title={choice.title}
            hint={describeChoice(choice, now)}
            disabled={isSaving}
            onClick={() => void save(choice.id)}
          />
        ))}
      </SettingsCard>

      {muted && (
        <SettingsCard label="Réactiver les notifications">
          <OptionRow
            icon={Notification01Icon}
            title="Réactiver les notifications"
            hint="Être prévenu de chaque message"
            tone="neutral"
            disabled={isSaving}
            onClick={() => void save(null)}
          />
        </SettingsCard>
      )}
    </>
  )
}
