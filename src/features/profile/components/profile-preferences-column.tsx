"use client"

import Link from "next/link"
import {
  AccountSetting01Icon,
  ArrowRight01Icon,
  Logout01Icon,
  Mic01Icon,
  Moon02Icon,
  Notification01Icon,
  PaintBrushIcon,
  UserShield01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button, buttonVariants } from "@/components/ui/button"
import { isAdmin } from "@/features/admin/lib/roles"
import type { SessionUser } from "@/features/auth/components/session-gate"
import { ROUTES } from "@/features/auth/lib/routes"
import { NotificationSettings } from "@/features/push/components/notification-settings"
import { QUIET_SETTINGS_ANCHOR } from "@/features/quiet-mode/components/quiet-mode-button"
import { QuietModeSettings } from "@/features/quiet-mode/components/quiet-mode-settings"
import { ThemeSettings } from "@/features/theme/components/theme-settings"
import { DeleteAccountDialog } from "./delete-account-dialog"
import { PROFILE_SCROLL_MT, ProfileCard, ProfileSection } from "./profile-section"
import { VoiceSettings } from "./voice-settings"

interface ProfilePreferencesColumnProps {
  user: SessionUser
  hasPassword: boolean | null
  onSignOut: () => void
}

/** Colonne droite du profil : préférences, puis actions de compte. */
export function ProfilePreferencesColumn({ user, hasPassword, onSignOut }: ProfilePreferencesColumnProps) {
  return (
    <>
      <div id="preferences" className={`${PROFILE_SCROLL_MT} flex flex-col gap-5 sm:gap-6`}>
        <ProfileSection title="Messages vocaux" icon={Mic01Icon}>
          <VoiceSettings />
        </ProfileSection>

        <ProfileSection title="Apparence" description="Clair, sombre, ou celui de l'appareil." icon={PaintBrushIcon}>
          <ThemeSettings />
        </ProfileSection>

        <ProfileSection title="Notifications" icon={Notification01Icon}>
          <NotificationSettings />
        </ProfileSection>

        <div id={QUIET_SETTINGS_ANCHOR} className={PROFILE_SCROLL_MT}>
          <ProfileSection
            title="Heures calmes"
            description="Sans son ni vibration ; les vocaux s'écoutent plus tard."
            icon={Moon02Icon}
          >
            <QuietModeSettings />
          </ProfileSection>
        </div>
      </div>

      <div id="compte" className={PROFILE_SCROLL_MT}>
        <ProfileSection
          title="Compte"
          description="Messages, photos et fichiers disparaissent une heure après avoir été vus."
          icon={AccountSetting01Icon}
        >
          <ProfileCard>
            {isAdmin(user) && (
              <Link
                href={ROUTES.admin}
                className={buttonVariants({
                  variant: "ghost",
                  className: "h-12 w-full justify-start gap-3 rounded-none px-4",
                })}
              >
                <HugeiconsIcon icon={UserShield01Icon} size={18} strokeWidth={2} aria-hidden />
                <span className="flex-1 text-left">Administration</span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={16}
                  strokeWidth={2}
                  aria-hidden
                  className="text-muted-foreground"
                />
              </Link>
            )}
            <Button
              variant="ghost"
              onClick={onSignOut}
              className="h-12 w-full justify-start gap-3 rounded-none px-4"
            >
              <HugeiconsIcon icon={Logout01Icon} size={18} strokeWidth={2} aria-hidden />
              Se déconnecter
            </Button>
            <DeleteAccountDialog hasPassword={hasPassword} />
          </ProfileCard>
        </ProfileSection>
      </div>
    </>
  )
}
