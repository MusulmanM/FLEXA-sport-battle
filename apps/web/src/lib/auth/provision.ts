import "server-only"
import type { Locale } from "@flexa/i18n"
import { serverEnv } from "@/env"
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server"
import type { TelegramIdentity } from "./telegram-oidc"

/**
 * One Telegram account = one FLEXA player (spec §8).
 *
 * Supabase Auth has no Telegram provider that also covers Mini App initData, so after WE have
 * verified the Telegram identity (OIDC id_token or initData HMAC) we:
 *  1. find or create the auth user (service role; app_metadata.telegram_id is trusted and
 *     the DB trigger creates the profile rows),
 *  2. mint a normal Supabase session for it (admin magic-link token, verified server-side),
 *     which sets the usual httpOnly session cookies.
 * Users never see or use the internal email address; it is never emailed.
 */
export async function signInWithTelegramIdentity(
  identity: TelegramIdentity,
  options: { locale: Locale; botCanMessage: boolean },
): Promise<{ userId: string; isNew: boolean }> {
  const env = serverEnv()
  const admin = createSupabaseAdminClient()
  const email = `tg${identity.telegramId}@${env.AUTH_EMAIL_DOMAIN}`

  const findExisting = async () => {
    const { data, error } = await admin
      .from("profile_private")
      .select("id")
      .eq("telegram_id", identity.telegramId)
      .maybeSingle()
    if (error) throw error
    return data?.id ?? null
  }

  let userId = await findExisting()
  let isNew = false

  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      app_metadata: { telegram_id: identity.telegramId },
      user_metadata: {
        display_name: identity.name,
        avatar_url: identity.pictureUrl,
        telegram_username: identity.username,
        locale: options.locale,
      },
    })
    if (error) {
      // A parallel sign-in may have created the user a moment ago.
      userId = await findExisting()
      if (!userId) throw error
    } else {
      userId = data.user.id
      isNew = true
    }
  }

  // Keep public Telegram details fresh (name and picture can change in Telegram).
  await admin
    .from("profiles")
    .update({ display_name: identity.name.slice(0, 64), avatar_url: identity.pictureUrl })
    .eq("id", userId)
  await admin
    .from("profile_private")
    .update({
      telegram_username: identity.username,
      ...(options.botCanMessage ? { bot_can_message: true } : {}),
    })
    .eq("id", userId)

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  })
  if (linkError) throw linkError

  const supabase = await createSupabaseServerClient()
  const { error: verifyError } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: link.properties.hashed_token,
  })
  if (verifyError) throw verifyError

  return { userId, isNew }
}

/** Rate limit by key using the DB limiter (works across serverless instances). */
export async function allowRequest(
  key: string,
  windowSeconds: number,
  max: number,
): Promise<boolean> {
  const admin = createSupabaseAdminClient()
  const { data, error } = await admin.rpc("hit_rate_limit", {
    p_key: key,
    p_window_seconds: windowSeconds,
    p_max: max,
  })
  if (error) {
    console.error("[rate-limit] failed open", error.message)
    return true
  }
  return data
}

export function clientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown"
  )
}
