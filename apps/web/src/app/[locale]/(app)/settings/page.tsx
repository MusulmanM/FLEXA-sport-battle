import { getTranslations, setRequestLocale } from "next-intl/server"
import { PageBody, PageHeader } from "@/components/page-header"
import { publicEnv } from "@/env.public"
import { SettingsView } from "@/features/profile/components/settings-view"
import { getCurrentUser } from "@/lib/auth/user"
import { localeFrom } from "@/i18n/params"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  return { title: (await getTranslations({ locale, namespace: "settings" }))("title") }
}

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const t = await getTranslations("settings")
  const user = (await getCurrentUser())!
  return (
    <>
      <PageHeader title={t("title")} />
      <PageBody>
        <SettingsView
          units={user.private.units}
          notifications={user.private.notifications_enabled}
          version={publicEnv.version}
        />
      </PageBody>
    </>
  )
}
