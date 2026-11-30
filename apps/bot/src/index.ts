import { webhookCallback } from "grammy"
import { createBot } from "./bot"
import { readBotEnv } from "./env"
import { createMemoryStore, createSupabaseStore, type BotStore } from "./store"

export { createBot, type CreateBotOptions } from "./bot"
export { readBotEnv, type BotEnv } from "./env"
export { createMemoryStore, createSupabaseStore, type BotStore } from "./store"

export function createStoreFromEnv(env = readBotEnv()): BotStore {
  if (env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SECRET_KEY) {
    return createSupabaseStore(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY)
  }
  console.warn("[bot] Supabase is not configured: using an empty in-memory store")
  return createMemoryStore()
}

/**
 * Web-standard request handler for the webhook route (Next.js route handler, Vercel).
 * Rejects calls without the secret token Telegram was given in setWebhook.
 */
export function createWebhookHandler(): (request: Request) => Promise<Response> {
  const env = readBotEnv()
  if (!env.TELEGRAM_WEBHOOK_SECRET)
    throw new Error("TELEGRAM_WEBHOOK_SECRET is required for webhooks")
  const bot = createBot({
    token: env.TELEGRAM_BOT_TOKEN,
    appUrl: env.APP_URL,
    store: createStoreFromEnv(env),
  })
  return webhookCallback(bot, "std/http", { secretToken: env.TELEGRAM_WEBHOOK_SECRET })
}
