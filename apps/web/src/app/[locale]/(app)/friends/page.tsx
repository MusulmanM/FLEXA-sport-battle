import { buildFriendInviteLinks } from "@flexa/core"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { PageBody, PageHeader } from "@/components/page-header"
import { serverEnv } from "@/env"
import { FriendsView } from "@/features/friends/components/friends-view"
import { getFriendRequests, getFriends } from "@/features/friends/queries"
import { getCurrentUser } from "@/lib/auth/user"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { localeFrom } from "@/i18n/params"

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await localeFrom(params)
  return { title: (await getTranslations({ locale, namespace: "friends" }))("title") }
}

const TABS = ["friends", "requests", "add"] as const

export default async function FriendsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const locale = await localeFrom(params)
  setRequestLocale(locale)
  const { tab } = await searchParams
  const t = await getTranslations("friends")
  const user = (await getCurrentUser())!
  const supabase = await createSupabaseServerClient()
  const env = serverEnv()

  const [friends, requests] = await Promise.all([
    getFriends(supabase, user.id),
    getFriendRequests(supabase, user.id),
  ])
  const links = buildFriendInviteLinks({
    botUsername: env.TELEGRAM_BOT_USERNAME,
    siteUrl: env.APP_URL,
    locale,
    code: user.profile.friend_code,
  })

  return (
    <>
      <PageHeader title={t("title")} />
      <PageBody>
        <FriendsView
          initialTab={
            TABS.includes(tab as (typeof TABS)[number]) ? (tab as (typeof TABS)[number]) : "friends"
          }
          friends={friends}
          incoming={requests.incoming}
          outgoing={requests.outgoing}
          friendCode={user.profile.friend_code}
          inviteLinks={links}
        />
      </PageBody>
    </>
  )
}
