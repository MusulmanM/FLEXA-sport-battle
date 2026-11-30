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
  const query = new URLSearchParams({ locale, next: safeNextPath(next, `/${locale}/home`) })
  const startUrl = `/api/auth/telegram/start?${query}`
  const googleUrl = `/api/auth/google/start?${query}`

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

        {/* Full navigations (not client routing): the server redirects to the provider. */}
        <div className="flex flex-col gap-3">
          <Button asChild variant="telegram" size="lg" block>
            <a href={startUrl}>{t("telegramButton")}</a>
          </Button>
          <div className="flex items-center gap-3 text-xs tracking-wider text-subtle uppercase">
            <span aria-hidden className="h-px flex-1 bg-border" />
            {t("or")}
            <span aria-hidden className="h-px flex-1 bg-border" />
          </div>
          <Button asChild variant="outline" size="lg" block>
            <a href={googleUrl}>
              <GoogleIcon />
              {t("googleButton")}
            </a>
          </Button>
        </div>

        <p className="text-sm text-muted">{t("botAccessNote")}</p>
        <p className="text-xs text-subtle">{t("terms")}</p>
      </div>
    </main>
  )
}

/** Google "G" mark, as required by Google's sign-in branding guidelines. */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z"
      />
    </svg>
  )
}
