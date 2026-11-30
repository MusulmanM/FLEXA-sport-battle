import { setRequestLocale } from "next-intl/server"
import { OnboardingFlow } from "@/features/profile/components/onboarding-flow"
import { redirect } from "@/i18n/navigation"
import { getCurrentUser, isOnboarded } from "@/lib/auth/user"
import { localeFrom } from "@/i18n/params"

export default async function OnboardingPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const user = await getCurrentUser()
  if (!user) return redirect({ href: "/login", locale })
  if (isOnboarded(user)) return redirect({ href: "/home", locale })

  return (
    <OnboardingFlow
      initial={{
        countryCode: user.profile.country_code,
        cityId: user.profile.city_id,
        username: user.profile.username ?? "",
        goal: user.private.goal,
        fitnessLevel: user.private.fitness_level,
        birthYear: user.private.birth_year,
      }}
    />
  )
}
