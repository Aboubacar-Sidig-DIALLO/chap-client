"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft01Icon, ArrowRight01Icon, Logout01Icon, UserShield01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { Button, buttonVariants } from "@/components/ui/button"
import { isAdmin } from "@/features/admin/lib/roles"
import { SessionGate, type SessionUser } from "@/features/auth/components/session-gate"
import { ROUTES } from "@/features/auth/lib/routes"
import { Section } from "@/features/social/components/section"
import { SignOutDialog } from "@/features/auth/components/sign-out-dialog"
import { NotificationSettings } from "@/features/push/components/notification-settings"
import { QUIET_SETTINGS_ANCHOR } from "@/features/quiet-mode/components/quiet-mode-button"
import { QuietModeSettings } from "@/features/quiet-mode/components/quiet-mode-settings"
import { SimpleModeSettings } from "@/features/simple-mode/components/simple-mode-settings"
import { ThemeSettings } from "@/features/theme/components/theme-settings"
import { PAGE_ENTRANCE } from "@/lib/motion"
import { ConnectedDevices } from "./connected-devices"
import { DeleteAccountDialog } from "./delete-account-dialog"
import { EmailField } from "./email-field"
import { NameField } from "./name-field"
import { PasskeySettings } from "./passkey-settings"
import { PasswordSettings } from "./password-settings"
import { PASSWORD_SETTINGS_ANCHOR } from "./password-setup-notice"
import { TRUSTED_DEVICES_ANCHOR, TrustedDevices } from "./trusted-devices"
import { VoiceSettings } from "./voice-settings"
import { usePasswordStatus } from "../hooks/use-password-status"

/** Une colonne de réglages : ses sections, espacées régulièrement. */
const COLUMN_CLASS = "flex flex-col gap-5"

/**
 * Profil : le mode simplifié, puis identité, sécurité, préférences et le compte. Une seule
 * colonne sur mobile ; sur grand écran, deux colonnes fixes — à gauche qui
 * l'on est et comment on entre, à droite comment l'application se comporte —
 * pour ne pas laisser de grands vides de part et d'autre.
 */
export function ProfileScreen({ user }: { user: SessionUser }) {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const { hasPassword, markSet } = usePasswordStatus()

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-5 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] lg:max-w-5xl lg:px-8">
      <header className="flex items-center gap-2">
        <Link
          href={ROUTES.home}
          aria-label="Retour à l'accueil"
          className={buttonVariants({ variant: "ghost", size: "icon", className: "-ml-2 size-10" })}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={20} strokeWidth={2} />
        </Link>
        <h1 className="text-lg font-semibold">Profil</h1>
      </header>

      {/* `items-start` : chaque colonne garde sa hauteur, sans s'étirer sur l'autre. */}
      <Effect {...PAGE_ENTRANCE} className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-x-10">
        {/* En tête, sur toute la largeur : vite trouvé par un proche qui l'active,
            et le chemin du retour reste évident pour qui l'a activé. */}
        <div className="lg:col-span-2">
          <SimpleModeSettings />
        </div>

        <div className={COLUMN_CLASS}>
          {/* Identité : le nom (ce que voient vos amis) et l'adresse (jamais montrée), modifiables sur place. */}
          <section aria-label="Identité" className="divide-y overflow-hidden rounded-3xl border bg-card">
            <NameField user={user} />
            <EmailField currentEmail={user.email} hasPassword={hasPassword} />
          </section>

          <div id={PASSWORD_SETTINGS_ANCHOR} className="scroll-mt-6">
            <Section title="Mot de passe">
              <PasswordSettings hasPassword={hasPassword} onPasswordSet={markSet} />
            </Section>
          </div>

          <Section title="Clés d'accès">
            <PasskeySettings user={user} />
          </Section>

          <Section title="Appareils connectés">
            <ConnectedDevices />
          </Section>

          {/* Atteint depuis l'email d'alerte de connexion. */}
          <div id={TRUSTED_DEVICES_ANCHOR} className="scroll-mt-6">
            <Section title="Appareils de confiance">
              <TrustedDevices />
            </Section>
          </div>
        </div>

        <div className={COLUMN_CLASS}>
          <Section title="Messages vocaux">
            <VoiceSettings />
          </Section>

          <Section title="Apparence">
            <ThemeSettings />
          </Section>

          <Section title="Notifications">
            <NotificationSettings />
          </Section>

          {/* Atteint depuis le menu « Ne pas déranger » de l'accueil. */}
          <div id={QUIET_SETTINGS_ANCHOR} className="scroll-mt-6">
            <Section title="Heures calmes">
              <QuietModeSettings />
            </Section>
          </div>

          <Section title="Compte">
            <div className="divide-y overflow-hidden rounded-3xl border bg-card">
              {isAdmin(user) && (
                <Link
                  href={ROUTES.admin}
                  className={buttonVariants({ variant: "ghost", className: "h-12 w-full justify-start gap-3 rounded-none px-4" })}
                >
                  <HugeiconsIcon icon={UserShield01Icon} size={18} strokeWidth={2} aria-hidden />
                  <span className="flex-1">Administration</span>
                  <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} aria-hidden className="text-muted-foreground" />
                </Link>
              )}
              <Button
                variant="ghost"
                onClick={() => setIsSigningOut(true)}
                className="h-12 w-full justify-start gap-3 rounded-none px-4"
              >
                <HugeiconsIcon icon={Logout01Icon} size={18} strokeWidth={2} aria-hidden />
                Se déconnecter
              </Button>
              <DeleteAccountDialog hasPassword={hasPassword} />
            </div>
            <p className="px-1 text-sm text-muted-foreground">
              Vos messages, photos et fichiers ne sont jamais conservés : ils disparaissent d&apos;eux-mêmes une
              heure après avoir été vus.
            </p>
          </Section>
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
