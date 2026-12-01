"use client"

import { useId, useState } from "react"
import {
  ArrowRight01Icon,
  SlidersHorizontalIcon,
  UserRemove01Icon,
  UserShield01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Swap } from "@/components/motion/swap"
import { Switch } from "@/components/ui/switch"
import { UserAvatar } from "@/features/chat/components/user-avatar"
import { cn } from "@/lib/utils"
import { GROUP_ACTIONS } from "../../lib/group-rights"
import type { GroupAction, GroupMember, GroupPermissions, GroupSummary } from "../../types"
import { toAvatarUser, ViewHeader, type RunAction } from "./shared"

/** Résumé des autorisations du groupe, en une ligne. */
function describePermissions(permissions: GroupPermissions) {
  const restricted = GROUP_ACTIONS.filter(({ action }) => !permissions[action])
  if (restricted.length === 0) return "Tout le monde peut écrire, envoyer des vocaux et appeler"
  if (restricted.length === GROUP_ACTIONS.length) return "Seuls les administrateurs peuvent participer"
  return `Réservé aux administrateurs : ${restricted.map(({ label }) => label.toLowerCase()).join(", ")}`
}

/** Propriétaire : accès aux autorisations de tous les membres, avec leur résumé. */
export function PermissionsRow({ group, onClick }: { group: GroupSummary; onClick: () => void }) {
  return (
    <SettingLinkRow
      icon={SlidersHorizontalIcon}
      label="Autorisations des membres"
      hint={describePermissions(group.permissions)}
      onClick={onClick}
    />
  )
}

interface SettingLinkRowProps {
  icon: IconSvgElement
  label: string
  hint: string
  tone?: SettingTone
  onClick: () => void
}

/** Une ligne de réglage qui ouvre son propre écran (une flèche l'annonce). */
export function SettingLinkRow({ icon, label, hint, tone, onClick }: SettingLinkRowProps) {
  return (
    <button type="button" onClick={onClick} className={cn(SETTING_ROW_CLASS, "w-full text-left")}>
      <SettingIcon icon={icon} tone={tone} />
      <SettingText label={label} hint={hint} />
      <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} aria-hidden className="shrink-0 text-muted-foreground" />
    </button>
  )
}

/**
 * Réglages réunis dans une même carte, séparés d'un filet : une liste
 * calme, à la manière des réglages du téléphone.
 */
export function SettingsCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="divide-y overflow-hidden rounded-2xl border bg-card">
      {children}
    </div>
  )
}

/** Couleur de l'icône d'un réglage, selon ce qu'il dit de l'état du groupe. */
export type SettingTone = "default" | "voice" | "warning"

const SETTING_TONES: Record<SettingTone, string> = {
  default: "bg-muted text-foreground/70",
  voice: "bg-voice/12 text-voice",
  warning: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
}

/** Une ligne de réglage, dans une `SettingsCard` : cible tactile large, survol discret. */
const SETTING_ROW_CLASS =
  "flex min-h-15 items-center gap-3 px-3.5 py-3 outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/60"

function SettingIcon({ icon, tone = "default" }: { icon: IconSvgElement; tone?: SettingTone }) {
  return (
    <span
      aria-hidden
      className={cn("grid size-9 shrink-0 place-items-center rounded-xl transition-colors", SETTING_TONES[tone])}
    >
      <HugeiconsIcon icon={icon} size={18} strokeWidth={2} />
    </span>
  )
}

function SettingText({ label, hint, labelId, hintId }: { label: string; hint: string | null; labelId?: string; hintId?: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span id={labelId} className="truncate font-medium">
        {label}
      </span>
      {hint && (
        <span id={hintId} className="truncate text-[13px] text-muted-foreground">
          {hint}
        </span>
      )}
    </span>
  )
}

interface GroupPermissionsViewProps {
  group: GroupSummary
  run: RunAction
  error: React.ReactNode
  onSave: (permissions: GroupPermissions) => Promise<void>
  onBack: () => void
}

/** Ce que tous les simples membres peuvent faire, d'un geste. */
export function GroupPermissionsView({ group, run, error, onSave, onBack }: GroupPermissionsViewProps) {
  return (
    <>
      <ViewHeader title="Autorisations" description="Pour tous les membres du groupe" onBack={onBack} />
      <PermissionSwitches
        values={group.permissions}
        run={run}
        onSave={onSave}
        hint={(action) => (group.permissions[action] ? "Tous les membres" : "Administrateurs seulement")}
      />
      {error}
      <p className="px-1 text-sm text-muted-foreground">
        Vous et les administrateurs gardez toujours tous les droits. Pour une seule personne, touchez son nom
        dans la liste des membres.
      </p>
    </>
  )
}

interface MemberSettingsViewProps {
  group: GroupSummary
  member: GroupMember
  run: RunAction
  error: React.ReactNode
  onRoleChange: (role: "admin" | "member") => Promise<void>
  onPermissionsChange: (permissions: GroupPermissions) => Promise<void>
  onRemove: () => Promise<void>
  onBack: () => void
}

/** Propriétaire : le rôle d'un membre, ses autorisations, son retrait du groupe. */
export function MemberSettingsView({
  group,
  member,
  run,
  error,
  onRoleChange,
  onPermissionsChange,
  onRemove,
  onBack,
}: MemberSettingsViewProps) {
  const [isSavingRole, setIsSavingRole] = useState(false)
  const isAdmin = member.role === "admin"

  async function toggleAdmin(next: boolean) {
    setIsSavingRole(true)
    await run(() => onRoleChange(next ? "admin" : "member"))
    setIsSavingRole(false)
  }

  return (
    <>
      <ViewHeader title={member.name} description={`Membre de « ${group.name} »`} onBack={onBack} />
      <div className="flex justify-center">
        <UserAvatar user={toAvatarUser(member)} className="size-20 text-2xl" />
      </div>

      <SettingsCard label="Rôle">
        <SettingRow
          icon={UserShield01Icon}
          label="Administrateur"
          hint="Ajoute des membres, supprime des messages"
          checked={isAdmin}
          disabled={isSavingRole}
          onCheckedChange={(next) => void toggleAdmin(next)}
          tone={isAdmin ? "voice" : "default"}
        />
      </SettingsCard>

      <section aria-labelledby="member-permissions" className="flex flex-col gap-1.5">
        <h3 id="member-permissions" className="px-1 text-sm font-medium">
          Autorisations
        </h3>
        {/* Nommé ou destitué : les autorisations et leur explication se fondent l'une dans l'autre. */}
        <Swap swapKey={isAdmin ? "admin" : "member"}>
        {isAdmin ? (
          <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            Un administrateur n&apos;est jamais restreint.
          </p>
        ) : (
          <PermissionSwitches
            values={member.permissions}
            run={run}
            onSave={onPermissionsChange}
            // Réservée aux administrateurs pour tout le groupe : rien à régler pour lui seul.
            lockedHint={(action) => (group.permissions[action] ? null : "Réservé aux administrateurs pour tout le groupe")}
          />
        )}
        </Swap>
      </section>
      {error}

      <ConfirmDialog
        trigger={
          <>
            <HugeiconsIcon icon={UserRemove01Icon} size={18} strokeWidth={2} aria-hidden />
            <span className="truncate">Retirer {member.name} du groupe</span>
          </>
        }
        triggerLabel={`Retirer ${member.name} du groupe`}
        triggerClassName="h-11 w-full sm:h-11 sm:w-full justify-center gap-2 rounded-2xl px-4 text-destructive hover:bg-destructive/10 hover:text-destructive"
        title={`Retirer ${member.name} ?`}
        description={`${member.name} ne fera plus partie de « ${group.name} » et n'aura plus accès à ses messages.`}
        confirmLabel="Retirer"
        onConfirm={() => {
          void run(onRemove).then((isRemoved) => {
            if (isRemoved) onBack()
          })
        }}
      />
    </>
  )
}

interface PermissionSwitchesProps {
  values: GroupPermissions
  run: RunAction
  onSave: (permissions: GroupPermissions) => Promise<void>
  /** Précision sous chaque action (ex. qui peut la faire). */
  hint?: (action: GroupAction) => string | null
  /** Action réglée ailleurs (pour tout le groupe) : interrupteur bloqué, avec sa raison. */
  lockedHint?: (action: GroupAction) => string | null
}

/** Un interrupteur par action ; chaque bascule s'enregistre aussitôt. */
function PermissionSwitches({ values, run, onSave, hint, lockedHint }: PermissionSwitchesProps) {
  const [savingAction, setSavingAction] = useState<GroupAction | null>(null)

  async function toggle(action: GroupAction, next: boolean) {
    setSavingAction(action)
    await run(() => onSave({ ...values, [action]: next }))
    setSavingAction(null)
  }

  return (
    <SettingsCard label="Autorisations">
      {GROUP_ACTIONS.map(({ action, label, icon }) => {
        const locked = lockedHint?.(action) ?? null
        return (
          <SettingRow
            key={action}
            icon={icon}
            label={label}
            hint={locked ?? hint?.(action) ?? null}
            checked={locked ? false : values[action]}
            disabled={locked !== null || savingAction !== null}
            onCheckedChange={(next) => void toggle(action, next)}
          />
        )
      })}
    </SettingsCard>
  )
}

interface SettingRowProps {
  icon: IconSvgElement
  label: string
  hint: string | null
  checked: boolean
  disabled: boolean
  onCheckedChange: (checked: boolean) => void
  tone?: SettingTone
}

/**
 * Un réglage à bascule, dans une `SettingsCard` : toute la ligne bascule
 * l'interrupteur (cible tactile large).
 */
export function SettingRow({ icon, label, hint, checked, disabled, onCheckedChange, tone = "default" }: SettingRowProps) {
  const labelId = useId()
  const hintId = useId()

  return (
    <label className={cn(SETTING_ROW_CLASS, "cursor-pointer", disabled && "cursor-not-allowed hover:bg-transparent")}>
      <SettingIcon icon={icon} tone={tone} />
      <SettingText label={label} hint={hint} labelId={labelId} hintId={hintId} />
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        aria-labelledby={labelId}
        aria-describedby={hint ? hintId : undefined}
      />
    </label>
  )
}

