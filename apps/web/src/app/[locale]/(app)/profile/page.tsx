import { Avatar, Button, Card, CardHeader, CardTitle, EmptyState } from "@flexa/ui"
import { ChevronRight, Medal, Pencil, Settings, Users } from "lucide-react"
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server"
import { countryFlag, countryName } from "@/components/country"
import { PageBody, PageHeader } from "@/components/page-header"
import { countFriends, countIncomingRequests } from "@/features/friends/queries"
import { Link } from "@/i18n/navigation"
import { getCurrentUser } from "@/lib/auth/user"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { localeFrom } from "@/i18n/params"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  return { title: (await getTranslations({ locale, namespace: "profile" }))("title") }
}

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const t = await getTranslations()
  const format = await getFormatter()
  const user = (await getCurrentUser())!
  const supabase = await createSupabaseServerClient()

  const [friends, requests, city] = await Promise.all([
    countFriends(supabase),
    countIncomingRequests(supabase, user.id),
    user.profile.city_id
      ? supabase
          .from("geo_cities")
          .select("name, names")
          .eq("id", user.profile.city_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ])
  const cityName = city.data
    ? ((city.data.names as Record<string, string> | null)?.[locale] ?? city.data.name)
    : null

  const { profile } = user
  const name = profile.display_name || profile.username || ""

  return (
    <>
      <PageHeader
        title={t("profile.title")}
        action={
          <Button asChild variant="ghost" size="icon" aria-label={t("profile.settings")}>
            <Link href="/settings">
              <Settings />
            </Link>
          </Button>
        }
      />
      <PageBody>
        <section className="flex flex-col items-center gap-3 pt-2 text-center">
          <Avatar
            src={profile.avatar_url}
            name={name}
            alt={t("a11y.avatarOf", { name })}
            size="xl"
          />
          <div>
            <h2 className="font-display text-3xl font-bold tracking-wide uppercase">{name}</h2>
            {profile.username ? <p className="text-muted">@{profile.username}</p> : null}
          </div>
          <p className="flex items-center gap-2 text-sm text-muted">
            {profile.country_code ? (
              <>
                <span aria-hidden className="text-lg">
                  {countryFlag(profile.country_code)}
                </span>
                {[cityName, countryName(profile.country_code, locale)].filter(Boolean).join(", ")}
              </>
            ) : null}
          </p>
          <p className="text-xs text-subtle">
            {t("profile.memberSince", {
              date: format.dateTime(new Date(profile.created_at), {
                year: "numeric",
                month: "long",
              }),
            })}
          </p>
          <Button asChild variant="secondary" size="sm">
            <Link href="/profile/edit">
              <Pencil aria-hidden />
              {t("profile.edit")}
            </Link>
          </Button>
        </section>

        <Link
          href="/friends"
          className="flex min-h-16 items-center gap-4 rounded-xl border border-border bg-surface px-4 shadow-card transition-colors hover:bg-surface-2"
        >
          <Users aria-hidden className="size-6 text-accent" />
          <span className="flex-1">
            <span className="block font-semibold">{t("profile.friends")}</span>
            <span className="tabular block text-sm text-muted">
              {t("profile.friendsCount", { count: friends })}
            </span>
          </span>
          {requests > 0 ? (
            <span className="tabular flex size-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-on-accent">
              {requests}
            </span>
          ) : null}
          <ChevronRight aria-hidden className="size-5 text-subtle rtl:rotate-180" />
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>{t("profile.statsTitle")}</CardTitle>
          </CardHeader>
          <EmptyState
            icon={<Medal />}
            title={t("common.comingSoon")}
            body={t("profile.statsEmpty")}
          />
        </Card>
      </PageBody>
    </>
  )
}
