import { getTranslations, setRequestLocale } from "next-intl/server"
import { PageBody, PageHeader } from "@/components/page-header"
import { ProfileEditor } from "@/features/profile/components/profile-editor"
import { getCurrentUser } from "@/lib/auth/user"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { localeFrom } from "@/i18n/params"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  return { title: (await getTranslations({ locale, namespace: "profile" }))("edit") }
}

export default async function ProfileEditPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const t = await getTranslations("profile")
  const user = (await getCurrentUser())!
  let cityName: string | null = null
  if (user.profile.city_id) {
    const supabase = await createSupabaseServerClient()
    const { data } = await supabase
      .from("geo_cities")
      .select("name, names")
      .eq("id", user.profile.city_id)
      .maybeSingle()
    cityName = data ? ((data.names as Record<string, string> | null)?.[locale] ?? data.name) : null
  }
  return (
    <>
      <PageHeader title={t("edit")} />
      <PageBody>
        <ProfileEditor
          cityName={cityName}
          initial={{
            countryCode: user.profile.country_code,
            cityId: user.profile.city_id,
            username: user.profile.username ?? "",
            goal: user.private.goal,
            fitnessLevel: user.private.fitness_level,
            birthYear: user.private.birth_year,
          }}
        />
      </PageBody>
    </>
  )
}
