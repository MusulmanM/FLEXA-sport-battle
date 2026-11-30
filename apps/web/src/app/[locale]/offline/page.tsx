import { EmptyState } from "@flexa/ui"
import { WifiOff } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { localeFrom } from "@/i18n/params"

/** Served by the service worker when a page cannot be loaded offline. */
export default async function OfflinePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const t = await getTranslations("offline")
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <EmptyState icon={<WifiOff />} title={t("title")} body={t("body")} />
    </main>
  )
}
