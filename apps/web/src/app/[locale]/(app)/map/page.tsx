import { EmptyState } from "@flexa/ui"
import { Globe2 } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { PageBody, PageHeader } from "@/components/page-header"
import { localeFrom } from "@/i18n/params"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  return { title: (await getTranslations({ locale, namespace: "map" }))("title") }
}

export default async function MapPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const t = await getTranslations()
  return (
    <>
      <PageHeader title={t("map.title")} />
      <PageBody>
        <EmptyState icon={<Globe2 />} title={t("common.comingSoon")} body={t("map.body")} />
      </PageBody>
    </>
  )
}
