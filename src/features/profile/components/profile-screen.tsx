"use client"

import { useState } from "react"
import { UserIcon } from "@hugeicons/core-free-icons"
import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { SessionGate, type SessionUser } from "@/features/auth/components/session-gate"
import { SignOutDialog } from "@/features/auth/components/sign-out-dialog"
import { SimpleModeSettings } from "@/features/simple-mode/components/simple-mode-settings"
import { PAGE_ENTRANCE } from "@/lib/motion"
import { EmailField } from "./email-field"
import { NameField } from "./name-field"
import { ProfileChrome, type ProfileNavItem } from "./profile-chrome"
import { ProfilePhotoField } from "./profile-photo-field"
import { ProfilePreferencesColumn } from "./profile-preferences-column"
import { ProfileSecurityColumn } from "./profile-security-column"
import { PROFILE_SCROLL_MT, ProfileCard, ProfileSection } from "./profile-section"
import { usePasswordStatus } from "../hooks/use-password-status"

const NAV_ITEMS: readonly ProfileNavItem[] = [
  { id: "identite", label: "Identité" },
  { id: "securite", label: "Sécurité" },
  { id: "preferences", label: "Préférences" },
  { id: "compte", label: "Compte" },
]

/**
 * Profil : identité, sécurité, préférences et compte. Une colonne sur mobile /
 * tablette ; deux colonnes à partir de `lg`.
 */
export function ProfileScreen({ user }: { user: SessionUser }) {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const { hasPassword, markSet } = usePasswordStatus()

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-4 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:gap-5 md:max-w-xl lg:max-w-5xl lg:gap-6 lg:px-8">
      <ProfileChrome user={user} items={NAV_ITEMS} />

      <Effect
        {...PAGE_ENTRANCE}
        className="grid gap-5 sm:gap-6 lg:grid-cols-2 lg:items-start lg:gap-x-8 lg:gap-y-6"
      >
        <div className="lg:col-span-2">
          <SimpleModeSettings />
        </div>

        <div className="flex flex-col gap-5 sm:gap-6">
          <div id="identite" className={PROFILE_SCROLL_MT}>
            <ProfileSection
              title="Identité"
              description="Votre photo et votre nom, ce que voient vos amis, et l'adresse qui ouvre votre compte."
              icon={UserIcon}
            >
              <ProfileCard>
                <ProfilePhotoField user={user} />
                <NameField user={user} />
                <EmailField currentEmail={user.email} hasPassword={hasPassword} />
              </ProfileCard>
            </ProfileSection>
          </div>

          <ProfileSecurityColumn user={user} hasPassword={hasPassword} onPasswordSet={markSet} />
        </div>

        <div className="flex flex-col gap-5 sm:gap-6">
          <ProfilePreferencesColumn
            user={user}
            hasPassword={hasPassword}
            onSignOut={() => setIsSigningOut(true)}
          />
        </div>
      </Effect>

      <SignOutDialog open={isSigningOut} onOpenChange={setIsSigningOut} />
    </main>
  )
}

/** Page de profil, réservée aux utilisateurs connectés. */
export function ProfilePage() {
  return <SessionGate>{(user) => <ProfileScreen user={user} />}</SessionGate>
}
