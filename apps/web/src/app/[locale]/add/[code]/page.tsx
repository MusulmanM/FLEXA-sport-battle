import { isFriendCode, normalizeFriendCode } from "@flexa/core"
import { Avatar, Button, Card, EmptyState } from "@flexa/ui"
import { Link2Off } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Wordmark } from "@/components/brand"
import { countryFlag } from "@/components/country"
import { hasSupabase } from "@/env"
import { AddFriendButton } from "@/features/friends/components/add-friend-button"
import { Link } from "@/i18n/navigation"
import { getCurrentUser } from "@/lib/auth/user"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { localeFrom } from "@/i18n/params"

/** Landing for QR codes and invite links: works before sign-in. */
export default async function AddFriendPage({
  params,
}: {
  params: Promise<{ locale: string; code: string }>
}) {
  const locale = await localeFrom(params)
  const { code: rawCode } = await params
  setRequestLocale(locale)
  const t = await getTranslations()
  const code = normalizeFriendCode(decodeURIComponent(rawCode))

  let inviter: {
    id: string
    username: string | null
    display_name: string
    avatar_url: string | null
    country_code: string | null
  } | null = null
  if (isFriendCode(code) && hasSupabase()) {
    const supabase = await createSupabaseServerClient()
    const { data } = await supabase.rpc("profile_by_friend_code", { p_code: code })
    inviter = data?.[0] ?? null
  }
  const user = inviter ? await getCurrentUser() : null
  const name = inviter ? inviter.display_name || inviter.username || "FLEXA" : ""

  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-8"
    >
      <header>
        <Link href="/">
          <Wordmark />
        </Link>
      </header>
      <div className="flex flex-1 flex-col justify-center py-10">
        {!inviter ? (
          <EmptyState
            icon={<Link2Off />}
            title={t("friends.invitePageInvalid")}
            action={
              <Button asChild size="sm">
                <Link href="/">{t("notFound.cta")}</Link>
              </Button>
            }
          />
        ) : (
          <Card className="flex flex-col items-center gap-4 py-8 text-center">
            <Avatar
              src={inviter.avatar_url}
              name={name}
              alt={t("a11y.avatarOf", { name })}
              size="xl"
            />
            <h1 className="font-display text-3xl font-bold tracking-wide uppercase">
              {t("friends.invitePageTitle", { name })}
            </h1>
            {inviter.username ? (
              <p className="text-muted">
                @{inviter.username}{" "}
                {inviter.country_code ? countryFlag(inviter.country_code) : null}
              </p>
            ) : null}
            <p className="text-sm text-muted">{t("friends.invitePageBody")}</p>
            {user ? (
              user.id === inviter.id ? (
                <p className="text-sm text-muted">{t("friends.cannotAddSelf")}</p>
              ) : (
                <AddFriendButton label={t("friends.invitePageCta")} target={{ code }} />
              )
            ) : (
              <Button asChild variant="telegram" size="lg" block>
                <Link href={{ pathname: "/login", query: { next: `/${locale}/add/${code}` } }}>
                  {t("friends.invitePageSignIn")}
                </Link>
              </Button>
            )}
          </Card>
        )}
      </div>
    </main>
  )
}
