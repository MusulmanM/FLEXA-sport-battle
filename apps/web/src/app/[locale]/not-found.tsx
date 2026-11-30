import { Button, EmptyState } from "@flexa/ui"
import { SearchX } from "lucide-react"
import { getTranslations } from "next-intl/server"
import { Link } from "@/i18n/navigation"

export default async function NotFound() {
  const t = await getTranslations("notFound")
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <EmptyState
        icon={<SearchX />}
        title={t("title")}
        action={
          <Button asChild>
            <Link href="/">{t("cta")}</Link>
          </Button>
        }
      />
    </main>
  )
}
