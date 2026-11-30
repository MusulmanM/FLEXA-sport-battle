import { parseStartPayload } from "@flexa/core"
import {
  formatMessage,
  isLocale,
  localeFromTelegram,
  localeNames,
  locales,
  type Locale,
  type MessageKey,
} from "@flexa/i18n"
import { Bot, InlineKeyboard, type Context } from "grammy"
import type { BotFullInfo } from "grammy/types"
import type { BotStore } from "./store"

export interface CreateBotOptions {
  token: string
  /** Public https origin of the web app. Mini App buttons need https. */
  appUrl: string
  store: BotStore
  /** Skip the getMe network call (tests, serverless cold starts with a cached value). */
  botInfo?: BotFullInfo
}

type Translate = (key: MessageKey, values?: Record<string, string | number>) => string

function appLink(appUrl: string, locale: Locale, path: string): string {
  return `${appUrl.replace(/\/+$/, "")}/${locale}${path}`
}

/** Mini App (web_app) buttons only accept https URLs; fall back to no button locally. */
function openButton(appUrl: string, text: string, url: string): InlineKeyboard | undefined {
  if (!appUrl.startsWith("https://")) return undefined
  return new InlineKeyboard().webApp(text, url)
}

export function createBot({ token, appUrl, store, botInfo }: CreateBotOptions): Bot {
  const bot = new Bot(token, botInfo ? { botInfo } : {})

  async function resolveLocale(
    ctx: Context,
  ): Promise<{ locale: Locale; known: boolean; name: string }> {
    const from = ctx.from
    const fallbackName = from?.first_name ?? ""
    if (!from) return { locale: localeFromTelegram(undefined), known: false, name: fallbackName }
    const user = await store.findUserByTelegramId(from.id)
    if (user && isLocale(user.locale)) {
      return { locale: user.locale, known: true, name: user.displayName || fallbackName }
    }
    return { locale: localeFromTelegram(from.language_code), known: !!user, name: fallbackName }
  }

  const translator =
    (locale: Locale): Translate =>
    (key, values) =>
      formatMessage(locale, key, values)

  bot.command("start", async (ctx) => {
    const { locale, known, name } = await resolveLocale(ctx)
    const t = translator(locale)
    if (known && ctx.from) await store.setNotifications(ctx.from.id, true)

    const payload = parseStartPayload(ctx.match)
    if (payload.type === "friend") {
      const invite = await store.findInvite(payload.code)
      if (invite) {
        await ctx.reply(t("bot.friendInvite", { name: invite.displayName }), {
          reply_markup: openButton(
            appUrl,
            t("bot.friendInviteOpen"),
            appLink(appUrl, locale, `/add/${payload.code}`),
          ),
        })
        return
      }
    }

    await ctx.reply(t(known ? "bot.welcomeBack" : "bot.welcome", { name }), {
      reply_markup: openButton(appUrl, t("bot.openApp"), appLink(appUrl, locale, "/home")),
    })
  })

  bot.command("help", async (ctx) => {
    const { locale } = await resolveLocale(ctx)
    await ctx.reply(translator(locale)("bot.help"))
  })

  bot.command("lang", async (ctx) => {
    const { locale } = await resolveLocale(ctx)
    const keyboard = new InlineKeyboard()
    locales.forEach((code, index) => {
      keyboard.text(localeNames[code], `lang:${code}`)
      if (index % 2 === 1) keyboard.row()
    })
    await ctx.reply(translator(locale)("bot.langPrompt"), { reply_markup: keyboard })
  })

  bot.callbackQuery(/^lang:(.+)$/, async (ctx) => {
    const requested = ctx.match[1]
    if (!isLocale(requested)) {
      await ctx.answerCallbackQuery()
      return
    }
    await store.setLocale(ctx.from.id, requested)
    const text = translator(requested)("bot.langSet")
    await ctx.answerCallbackQuery({ text })
    await ctx.editMessageText(text)
  })

  bot.command("stop", async (ctx) => {
    const { locale } = await resolveLocale(ctx)
    if (ctx.from) await store.setNotifications(ctx.from.id, false)
    await ctx.reply(translator(locale)("bot.stopDone"))
  })

  bot.on("message", async (ctx) => {
    const { locale } = await resolveLocale(ctx)
    await ctx.reply(translator(locale)("bot.unknown"))
  })

  bot.catch((error) => {
    console.error("[bot] update failed", error.ctx.update.update_id, error.error)
  })

  return bot
}
