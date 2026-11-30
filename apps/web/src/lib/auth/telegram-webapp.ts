import { createHmac, timingSafeEqual } from "node:crypto"
import { z } from "zod"
import type { TelegramIdentity } from "./telegram-oidc"

/**
 * Validates Telegram Mini App `initData` on the server.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * secret_key = HMAC_SHA256(key = "WebAppData", message = bot_token)
 * hash       = hex(HMAC_SHA256(key = secret_key, message = data_check_string))
 * data_check_string = every field except `hash`, sorted by key, "key=value" joined by "\n".
 */
const MAX_AGE_SECONDS = 24 * 60 * 60

const userSchema = z.object({
  id: z.number().int().positive(),
  first_name: z.string().default(""),
  last_name: z.string().optional(),
  username: z.string().optional(),
  language_code: z.string().optional(),
  photo_url: z.string().optional(),
  allows_write_to_pm: z.boolean().optional(),
})

export interface MiniAppIdentity extends TelegramIdentity {
  languageCode: string | null
  allowsWriteToPm: boolean
}

export type InitDataError = "missing_hash" | "bad_hash" | "expired" | "no_user"

export function validateInitData(
  initData: string,
  botToken: string,
  now: Date = new Date(),
): { ok: true; identity: MiniAppIdentity } | { ok: false; error: InitDataError } {
  const params = new URLSearchParams(initData)
  const hash = params.get("hash")
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return { ok: false, error: "missing_hash" }
  params.delete("hash")

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n")

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest()
  const expected = createHmac("sha256", secretKey).update(dataCheckString).digest()
  const received = Buffer.from(hash, "hex")
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return { ok: false, error: "bad_hash" }
  }

  const authDate = Number(params.get("auth_date"))
  if (!Number.isFinite(authDate) || now.getTime() / 1000 - authDate > MAX_AGE_SECONDS) {
    return { ok: false, error: "expired" }
  }

  const rawUser = params.get("user")
  if (!rawUser) return { ok: false, error: "no_user" }
  const parsed = userSchema.safeParse(JSON.parse(rawUser))
  if (!parsed.success) return { ok: false, error: "no_user" }
  const user = parsed.data

  return {
    ok: true,
    identity: {
      telegramId: user.id,
      name: [user.first_name, user.last_name].filter(Boolean).join(" ").trim(),
      username: user.username ?? null,
      pictureUrl: user.photo_url?.startsWith("https://") ? user.photo_url : null,
      languageCode: user.language_code ?? null,
      allowsWriteToPm: user.allows_write_to_pm ?? false,
    },
  }
}
