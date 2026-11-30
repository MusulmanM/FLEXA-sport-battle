import { Avatar, Button, Card, CardDescription, CardHeader, CardTitle, EmptyState } from "@flexa/ui"
import { Bot, ListChecks, UserPlus } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Wordmark } from "@/components/brand"
import { countFriends } from "@/features/friends/queries"
import { Link } from "@/i18n/navigation"
import { getCurrentUser } from "@/lib/auth/user"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { localeFrom } from "@/i18n/params"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  const t = await getTranslations({ locale, namespace: "nav" })
  return { title: t("home") }
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const t = await getTranslations()
  const user = (await getCurrentUser())!
  const friends = await countFriends(await createSupabaseServerClient())
  const name = user.profile.display_name || user.profile.username || ""
  const profileIncomplete = !user.private.goal || !user.private.fitness_level

  return (
    <>
      <header className="mx-auto flex max-w-lg items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <Wordmark className="text-xl" />
        <Link href="/profile" aria-label={t("nav.profile")}>
          <Avatar
            src={user.profile.avatar_url}
            name={name}
            alt={t("a11y.avatarOf", { name })}
            size="sm"
          />
        </Link>
      </header>

      <main id="main" className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-6">
        <h1 className="font-display text-4xl font-bold tracking-wide uppercase">
          {t("home.greeting", { name: user.profile.username ?? name })}
        </h1>

        {profileIncomplete ? (
          <Card className="flex items-center justify-between gap-3 border-accent/40">
            <p className="font-semibold">{t("home.completeProfile")}</p>
            <Button asChild size="sm">
              <Link href="/profile/edit">{t("home.completeProfileCta")}</Link>
            </Button>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>{t("home.todayTitle")}</CardTitle>
          </CardHeader>
          <EmptyState
            icon={<ListChecks />}
            title={t("home.questsTitle")}
            body={t("home.questsEmpty")}
          />
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("home.friendsTitle")}</CardTitle>
            <span className="tabular text-sm text-muted">
              {t("profile.friendsCount", { count: friends })}
            </span>
          </CardHeader>
          <CardDescription>{t("home.friendsBody")}</CardDescription>
          <Button asChild variant="secondary" block className="mt-4">
            <Link href="/friends?tab=add">
              <UserPlus aria-hidden />
              {t("home.friendsCta")}
            </Link>
          </Button>
        </Card>

        <Card className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent-2/15 text-accent-2">
            <Bot aria-hidden className="size-6" />
          </span>
          <div>
            <h2 className="font-semibold">{t("home.coachTitle")}</h2>
            <p className="text-sm text-muted">{t("home.coachBody")}</p>
            <p className="mt-2 text-xs font-semibold tracking-wide text-accent-2 uppercase">
              {t("common.comingSoon")}
            </p>
          </div>
        </Card>
      </main>
    </>
  )
}
