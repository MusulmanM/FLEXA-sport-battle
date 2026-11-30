import type { BotFullInfo, Update } from "grammy/types"
import { beforeEach, describe, expect, it } from "vitest"
import { createBot } from "./bot"
import { createMemoryStore } from "./store"

const botInfo = {
  id: 42,
  is_bot: true,
  first_name: "FLEXA",
  username: "flexa_test_bot",
  can_join_groups: true,
  can_read_all_group_messages: false,
  supports_inline_queries: false,
  can_connect_to_business: false,
  has_main_web_app: false,
  has_topics_enabled: false,
  allows_users_to_create_topics: false,
} as unknown as BotFullInfo

type Call = { method: string; payload: Record<string, unknown> }

function setup(store = createMemoryStore()) {
  const bot = createBot({ token: "42:TEST", appUrl: "https://flexa.example", store, botInfo })
  const calls: Call[] = []
  bot.api.config.use(async (_prev, method, payload) => {
    calls.push({ method, payload: payload as Record<string, unknown> })
    return { ok: true, result: true } as never
  })
  return { bot, calls, store }
}

let updateId = 1
function message(text: string, languageCode = "uz"): Update {
  const entities = text.startsWith("/")
    ? [{ type: "bot_command" as const, offset: 0, length: text.split(" ")[0]!.length }]
    : undefined
  return {
    update_id: updateId++,
    message: {
      message_id: updateId,
      date: 0,
      chat: { id: 7, type: "private", first_name: "Aziz" },
      from: { id: 7, is_bot: false, first_name: "Aziz", language_code: languageCode },
      text,
      ...(entities ? { entities } : {}),
    },
  } as Update
}

describe("bot", () => {
  beforeEach(() => {
    updateId = 1
  })

  it("welcomes new users in their Telegram language with a Mini App button", async () => {
    const { bot, calls } = setup()
    await bot.handleUpdate(message("/start", "ru"))
    const reply = calls.find((c) => c.method === "sendMessage")!
    expect(reply.payload.text).toContain("Добро пожаловать в FLEXA, Aziz")
    expect(JSON.stringify(reply.payload.reply_markup)).toContain("https://flexa.example/ru/home")
  })

  it("uses the saved profile language and re-enables notifications for known users", async () => {
    const store = createMemoryStore({
      users: { 7: { id: "u1", locale: "en", displayName: "Aziz B" } },
    })
    const { bot, calls } = setup(store)
    await bot.handleUpdate(message("/start", "ru"))
    expect(calls.find((c) => c.method === "sendMessage")!.payload.text).toContain(
      "Welcome back, Aziz B",
    )
    expect(store.notifications.get(7)).toBe(true)
  })

  it("opens the add-friend page for friend deep links", async () => {
    const store = createMemoryStore({
      invites: { AB3DEF9H: { displayName: "Bek", username: "bek" } },
    })
    const { bot, calls } = setup(store)
    await bot.handleUpdate(message("/start f_AB3DEF9H"))
    const reply = calls.find((c) => c.method === "sendMessage")!
    expect(reply.payload.text).toContain("Bek")
    expect(JSON.stringify(reply.payload.reply_markup)).toContain("/uz/add/AB3DEF9H")
  })

  it("turns notifications off with /stop", async () => {
    const store = createMemoryStore({
      users: { 7: { id: "u1", locale: "uz", displayName: "Aziz" } },
    })
    const { bot, calls } = setup(store)
    await bot.handleUpdate(message("/stop"))
    expect(store.notifications.get(7)).toBe(false)
    expect(calls.find((c) => c.method === "sendMessage")!.payload.text).toContain("oʻchirildi")
  })

  it("answers unknown text with a hint", async () => {
    const { bot, calls } = setup()
    await bot.handleUpdate(message("salom", "en"))
    expect(calls.find((c) => c.method === "sendMessage")!.payload.text).toContain("/help")
  })
})
