import { EmptyState } from "@flexa/ui"
import { Trophy } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { PageBody, PageHeader } from "@/components/page-header"
import { localeFrom } from "@/i18n/params"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  return { title: (await getTranslations({ locale, namespace: "ranks" }))("title") }
}

export default async function RanksPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const t = await getTranslations()
  return (
    <>
      <PageHeader title={t("ranks.title")} />
      <PageBody>
        <EmptyState icon={<Trophy />} title={t("common.comingSoon")} body={t("ranks.body")} />
      </PageBody>
    </>
  )
}
