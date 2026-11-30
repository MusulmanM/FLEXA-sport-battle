import type { Database } from "@flexa/db"
import type { Locale } from "@flexa/i18n"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"

export interface BotUser {
  id: string
  locale: string
  displayName: string
}

export interface InviteCard {
  displayName: string
  username: string | null
}

/** Everything the bot reads or writes. In-memory in tests, Supabase (service role) in prod. */
export interface BotStore {
  findUserByTelegramId(telegramId: number): Promise<BotUser | null>
  setNotifications(telegramId: number, enabled: boolean): Promise<void>
  setLocale(telegramId: number, locale: Locale): Promise<void>
  findInvite(friendCode: string): Promise<InviteCard | null>
}

export function createSupabaseStore(url: string, secretKey: string): BotStore {
  const db: SupabaseClient<Database> = createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return {
    async findUserByTelegramId(telegramId) {
      const { data, error } = await db
        .from("profile_private")
        .select("id, locale, profiles!inner(display_name)")
        .eq("telegram_id", telegramId)
        .maybeSingle()
      if (error) throw error
      if (!data) return null
      return { id: data.id, locale: data.locale, displayName: data.profiles.display_name }
    },

    async setNotifications(telegramId, enabled) {
      const { error } = await db
        .from("profile_private")
        // Starting or stopping the bot is an explicit signal about bot messages.
        .update({ notifications_enabled: enabled, bot_can_message: enabled })
        .eq("telegram_id", telegramId)
      if (error) throw error
    },

    async setLocale(telegramId, locale) {
      const { error } = await db
        .from("profile_private")
        .update({ locale })
        .eq("telegram_id", telegramId)
      if (error) throw error
    },

    async findInvite(friendCode) {
      const { data, error } = await db.rpc("profile_by_friend_code", { p_code: friendCode })
      if (error) throw error
      const row = data?.[0]
      return row
        ? { displayName: row.display_name || row.username || "FLEXA", username: row.username }
        : null
    },
  }
}

/** Used when Supabase is not configured yet (local dev) and in tests. */
export function createMemoryStore(
  seed: { users?: Record<number, BotUser>; invites?: Record<string, InviteCard> } = {},
): BotStore & {
  notifications: Map<number, boolean>
} {
  const users = new Map(Object.entries(seed.users ?? {}).map(([k, v]) => [Number(k), { ...v }]))
  const notifications = new Map<number, boolean>()
  return {
    notifications,
    async findUserByTelegramId(telegramId) {
      return users.get(telegramId) ?? null
    },
    async setNotifications(telegramId, enabled) {
      notifications.set(telegramId, enabled)
    },
    async setLocale(telegramId, locale) {
      const user = users.get(telegramId)
      if (user) user.locale = locale
    },
    async findInvite(friendCode) {
      return seed.invites?.[friendCode] ?? null
    },
  }
}
