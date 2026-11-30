/**
 * Local development: long polling (no public URL needed).
 * Removes any webhook first — run `pnpm bot:setup` again before relying on production.
 */
import { createBot } from "./bot"
import { readBotEnv } from "./env"
import { createStoreFromEnv } from "./index"

const env = readBotEnv()
const bot = createBot({
  token: env.TELEGRAM_BOT_TOKEN,
  appUrl: env.APP_URL,
  store: createStoreFromEnv(env),
})

await bot.api.deleteWebhook()
const me = await bot.api.getMe()
console.log(`[bot] @${me.username} polling… (Ctrl+C to stop)`)
process.once("SIGINT", () => bot.stop())
process.once("SIGTERM", () => bot.stop())
await bot.start()
