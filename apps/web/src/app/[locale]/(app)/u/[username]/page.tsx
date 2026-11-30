import { presenceStatus, validateNickname } from "@flexa/core"
import { Avatar, Badge, EmptyState, StatusDot } from "@flexa/ui"
import { UserX } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { countryFlag, countryName } from "@/components/country"
import { PageBody, PageHeader } from "@/components/page-header"
import { AddFriendButton } from "@/features/friends/components/add-friend-button"
import { redirect } from "@/i18n/navigation"
import { getCurrentUser } from "@/lib/auth/user"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { localeFrom } from "@/i18n/params"

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ locale: string; username: string }>
}) {
  const locale = await localeFrom(params)
  const { username: raw } = await params
  setRequestLocale(locale)
  const t = await getTranslations()
  const me = (await getCurrentUser())!
  const nickname = validateNickname(decodeURIComponent(raw))

  const supabase = await createSupabaseServerClient()
  const { data: player } = nickname.ok
    ? await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url, country_code, last_seen_at, activity")
        .eq("username", nickname.value)
        .maybeSingle()
    : { data: null }

  if (player?.id === me.id) return redirect({ href: "/profile", locale })

  if (!player) {
    return (
      <>
        <PageHeader title={t("profile.title")} />
        <PageBody>
          <EmptyState icon={<UserX />} title={t("profile.notFound")} />
        </PageBody>
      </>
    )
  }

  const [a, b] = me.id < player.id ? [me.id, player.id] : [player.id, me.id]
  const { data: friendship } = await supabase
    .from("friendships")
    .select("level")
    .eq("user_a", a)
    .eq("user_b", b)
    .maybeSingle()
  const status = presenceStatus(player.last_seen_at, player.activity)
  const name = player.display_name || player.username || ""

  return (
    <>
      <PageHeader title={`@${player.username}`} />
      <PageBody>
        <section className="flex flex-col items-center gap-3 pt-2 text-center">
          <Avatar
            src={player.avatar_url}
            name={name}
            alt={t("a11y.avatarOf", { name })}
            size="xl"
          />
          <h2 className="font-display text-3xl font-bold tracking-wide uppercase">{name}</h2>
          <p className="flex items-center gap-2 text-sm text-muted">
            <StatusDot status={status} />
            {t(`friends.status.${status}`)}
            {player.country_code ? (
              <>
                {" · "}
                <span aria-hidden>{countryFlag(player.country_code)}</span>
                {countryName(player.country_code, locale)}
              </>
            ) : null}
          </p>
          {friendship ? (
            <Badge tone="accent">{t("friends.level", { level: friendship.level })}</Badge>
          ) : (
            <div className="w-full max-w-xs pt-2">
              <AddFriendButton label={t("friends.send")} target={{ userId: player.id }} />
            </div>
          )}
        </section>
      </PageBody>
    </>
  )
}
