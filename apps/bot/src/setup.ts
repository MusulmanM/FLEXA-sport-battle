/**
 * One-time (idempotent) bot configuration for production:
 * webhook, commands and descriptions per language, and the Mini App menu button.
 *
 *   pnpm bot:setup
 */
import { formatMessage, telegramLanguageCodes, type Locale } from "@flexa/i18n"
import { Api } from "grammy"
import type { LanguageCode } from "grammy/types"
import { readBotEnv } from "./env"

const env = readBotEnv()
if (!env.APP_URL.startsWith("https://"))
  throw new Error("APP_URL must be https for webhooks and Mini Apps")
if (!env.TELEGRAM_WEBHOOK_SECRET) throw new Error("TELEGRAM_WEBHOOK_SECRET is required")

const api = new Api(env.TELEGRAM_BOT_TOKEN)
const appUrl = env.APP_URL.replace(/\/+$/, "")

function commands(locale: Locale) {
  return [
    { command: "start", description: formatMessage(locale, "bot.commandStart") },
    { command: "lang", description: formatMessage(locale, "bot.commandLang") },
    { command: "stop", description: formatMessage(locale, "bot.commandStop") },
    { command: "help", description: formatMessage(locale, "bot.commandHelp") },
  ]
}

await api.setWebhook(`${appUrl}/api/telegram/webhook`, {
  secret_token: env.TELEGRAM_WEBHOOK_SECRET,
  allowed_updates: ["message", "callback_query"],
})
console.log("✓ webhook")

// Default (no language_code) = English; then each supported Telegram language.
await api.setMyCommands(commands("en"))
await api.setMyDescription(formatMessage("en", "bot.description"))
await api.setMyShortDescription(formatMessage("en", "bot.descriptionShort"))
for (const [locale, languageCode] of Object.entries(telegramLanguageCodes) as [
  Locale,
  LanguageCode,
][]) {
  await api.setMyCommands(commands(locale), { language_code: languageCode })
  await api.setMyDescription(formatMessage(locale, "bot.description"), {
    language_code: languageCode,
  })
  await api.setMyShortDescription(formatMessage(locale, "bot.descriptionShort"), {
    language_code: languageCode,
  })
}
console.log("✓ commands and descriptions")

// The web app picks the language from the Telegram user / browser on first open.
await api.setChatMenuButton({
  menu_button: { type: "web_app", text: "FLEXA", web_app: { url: `${appUrl}/` } },
})
console.log("✓ menu button →", `${appUrl}/`)
