import { Button, Card } from "@flexa/ui"
import { Bot, Camera, MapPinned, ShieldCheck, Swords, Users } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Wordmark } from "@/components/brand"
import { LanguageSwitcher } from "@/components/language-switcher"
import { Link } from "@/i18n/navigation"
import { getCurrentUser } from "@/lib/auth/user"
import { localeFrom } from "@/i18n/params"

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const t = await getTranslations("landing")
  const user = await getCurrentUser()

  const features = [
    { icon: Camera, title: t("featureCameraTitle"), body: t("featureCameraBody") },
    { icon: Swords, title: t("featureDuelsTitle"), body: t("featureDuelsBody") },
    { icon: MapPinned, title: t("featureRunTitle"), body: t("featureRunBody") },
    { icon: Bot, title: t("featureCoachTitle"), body: t("featureCoachBody") },
    { icon: Users, title: t("featureClansTitle"), body: t("featureClansBody") },
  ]

  return (
    <div className="relative min-h-dvh overflow-hidden">
      {/* Accent glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-accent/10 blur-3xl"
      />
      <header className="relative mx-auto flex max-w-lg items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <Wordmark />
        <LanguageSwitcher />
      </header>

      <main id="main" className="relative mx-auto max-w-lg px-4 pt-10 pb-16">
        <section className="flex flex-col gap-5">
          <h1 className="font-display text-5xl leading-[0.95] font-bold tracking-wide uppercase sm:text-6xl">
            {t("heroTitle")}
          </h1>
          <p className="text-lg text-muted">{t("heroSubtitle")}</p>
          <Button asChild variant={user ? "primary" : "telegram"} size="lg" block>
            {user ? (
              <Link href="/home">{t("ctaHome")}</Link>
            ) : (
              <Link href="/login">
                <TelegramIcon />
                {t("cta")}
              </Link>
            )}
          </Button>
          <p className="text-center text-sm text-subtle">{t("free")}</p>
        </section>

        <Card className="mt-10 flex items-start gap-3 border-accent/30 bg-accent/5">
          <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-accent" />
          <div>
            <h2 className="font-semibold">{t("privacyTitle")}</h2>
            <p className="text-sm text-muted">{t("privacyBody")}</p>
          </div>
        </Card>

        <section className="mt-10" aria-labelledby="features">
          <h2
            id="features"
            className="mb-4 font-display text-2xl font-semibold tracking-wide uppercase"
          >
            {t("featuresTitle")}
          </h2>
          <ul className="grid gap-3">
            {features.map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <Card className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-accent">
                    <Icon aria-hidden className="size-6" />
                  </span>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="text-sm text-muted">{body}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}

function TelegramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M21.9 4.6 18.7 19.7c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.6 13.5l-4.7-1.5c-1-.3-1-1 .2-1.5l18.4-7.1c.9-.3 1.6.2 1.4 1.2Z" />
    </svg>
  )
}
