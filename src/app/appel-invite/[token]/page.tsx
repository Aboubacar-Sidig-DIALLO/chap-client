import { Suspense } from "react"
import type { Metadata } from "next"
import { PageLoading } from "@/components/page-loading"
import { CallInvitePage } from "@/features/call-invitees/components/call-invite-page"

export const metadata: Metadata = {
  title: "Rejoindre l'appel",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

/** Invitation à un appel entre amis élargi : compte connecté, jeton dédié. */
export default function CallInviteRoute() {
  return (
    <Suspense fallback={<PageLoading />}>
      <CallInvitePage />
    </Suspense>
  )
}
