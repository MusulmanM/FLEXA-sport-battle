import { Button, Card } from "@flexa/ui"
import { AlertTriangle } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Wordmark } from "@/components/brand"
import { LanguageSwitcher } from "@/components/language-switcher"
import { redirect } from "@/i18n/navigation"
import { safeNextPath } from "@/lib/auth/flow-cookie"
import { getCurrentUser } from "@/lib/auth/user"
import { localeFrom } from "@/i18n/params"

const ERRORS = ["cancelled", "expired", "invalid", "unavailable", "generic"] as const
type LoginError = (typeof ERRORS)[number]

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  const t = await getTranslations({ locale, namespace: "auth" })
  return { title: t("title") }
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ error?: string; next?: string }>
}) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const { error, next } = await searchParams
  const t = await getTranslations("auth")

  if (await getCurrentUser()) redirect({ href: "/home", locale })

  const loginError: LoginError | null = ERRORS.includes(error as LoginError)
    ? (error as LoginError)
    : null
  const startUrl = `/api/auth/telegram/start?${new URLSearchParams({
    locale,
    next: safeNextPath(next, `/${locale}/home`),
  })}`

  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-8"
    >
      <header className="flex items-center justify-between">
        <Wordmark />
        <LanguageSwitcher />
      </header>

      <div className="flex flex-1 flex-col justify-center gap-6 py-10">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{t("title")}</h1>
          <p className="mt-2 text-muted">{t("subtitle")}</p>
        </div>

        {loginError ? (
          <Card role="alert" className="flex items-start gap-3 border-loss/40 bg-loss/10">
            <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-loss" />
            <p className="text-sm">{t(`errors.${loginError}`)}</p>
          </Card>
        ) : null}

        {/* Full navigation (not client routing): the server redirects to Telegram. */}
        <Button asChild variant="telegram" size="lg" block>
          <a href={startUrl}>{t("telegramButton")}</a>
        </Button>

        <p className="text-sm text-muted">{t("botAccessNote")}</p>
        <p className="text-xs text-subtle">{t("terms")}</p>
      </div>
    </main>
  )
}
