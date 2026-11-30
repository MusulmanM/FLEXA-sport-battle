import { z } from "zod"

/** `KEY=` (empty) in an .env file means "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional())

const schema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[\w-]{30,}$/, "invalid bot token format"),
  /** Secret Telegram sends in X-Telegram-Bot-Api-Secret-Token on every webhook call. */
  TELEGRAM_WEBHOOK_SECRET: optional(z.string().regex(/^[A-Za-z0-9_-]{32,256}$/)),
  /** Public site origin, e.g. https://flexa.uz (Mini App + links). */
  APP_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: optional(z.url()),
  SUPABASE_SECRET_KEY: optional(z.string().min(20)),
})

export type BotEnv = z.infer<typeof schema>

export function readBotEnv(source: NodeJS.ProcessEnv = process.env): BotEnv {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")
    throw new Error(`Invalid bot environment: ${fields}`)
  }
  return parsed.data
}
