"use client"

import { FingerPrintIcon, LockPasswordIcon, SmartPhone01Icon, UserShield01Icon } from "@hugeicons/core-free-icons"
import type { SessionUser } from "@/features/auth/components/session-gate"
import { ConnectedDevices } from "./connected-devices"
import { PasskeySettings } from "./passkey-settings"
import { PasswordSettings } from "./password-settings"
import { PASSWORD_SETTINGS_ANCHOR } from "./password-setup-notice"
import { PROFILE_SCROLL_MT, ProfileSection } from "./profile-section"
import { TRUSTED_DEVICES_ANCHOR, TrustedDevices } from "./trusted-devices"

interface ProfileSecurityColumnProps {
  user: SessionUser
  hasPassword: boolean | null
  onPasswordSet: () => void
}

/** Colonne gauche du profil : mot de passe, clés d'accès et appareils. */
export function ProfileSecurityColumn({ user, hasPassword, onPasswordSet }: ProfileSecurityColumnProps) {
  return (
    <div id="securite" className={`${PROFILE_SCROLL_MT} flex flex-col gap-5 sm:gap-6`}>
      <div id={PASSWORD_SETTINGS_ANCHOR} className={PROFILE_SCROLL_MT}>
        <ProfileSection title="Mot de passe" icon={LockPasswordIcon}>
          <PasswordSettings hasPassword={hasPassword} onPasswordSet={onPasswordSet} />
        </ProfileSection>
      </div>

      <ProfileSection
        title="Clés d'accès"
        description="Empreinte, visage ou code — rien à taper, inutilisable sur un site imitateur."
        icon={FingerPrintIcon}
      >
        <PasskeySettings user={user} />
      </ProfileSection>

      <ProfileSection
        title="Appareils connectés"
        description="Un appareil perdu ? Déconnectez-le : plus de messages ni de notifications."
        icon={SmartPhone01Icon}
      >
        <ConnectedDevices />
      </ProfileSection>

      <div id={TRUSTED_DEVICES_ANCHOR} className={PROFILE_SCROLL_MT}>
        <ProfileSection
          title="Appareils de confiance"
          description="Votre adresse y suffit 90 jours. Inconnu ? Oubliez-le et changez le mot de passe."
          icon={UserShield01Icon}
        >
          <TrustedDevices />
        </ProfileSection>
      </div>
    </div>
  )
}
