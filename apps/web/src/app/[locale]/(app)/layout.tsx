import type { ReactNode } from "react"
import { BottomNav } from "@/components/bottom-nav"
import { PresenceHeartbeat } from "@/components/presence-heartbeat"
import { redirect } from "@/i18n/navigation"
import { getCurrentUser, isOnboarded } from "@/lib/auth/user"
import { localeFrom } from "@/i18n/params"

/** Signed-in area: requires a session and a finished onboarding. */
export default async function AppLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const locale = await localeFrom(params)
  const user = await getCurrentUser()
  if (!user) return redirect({ href: "/login", locale })
  if (!isOnboarded(user)) return redirect({ href: "/onboarding", locale })

  return (
    <div className="pb-nav min-h-dvh">
      {children}
      <BottomNav />
      <PresenceHeartbeat />
    </div>
  )
}
