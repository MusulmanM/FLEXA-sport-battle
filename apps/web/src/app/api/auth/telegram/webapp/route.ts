import { isLocale, localeFromTelegram } from "@flexa/i18n"
import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env"
import { allowRequest, clientIp, signInWithTelegramIdentity } from "@/lib/auth/provision"
import { validateInitData } from "@/lib/auth/telegram-webapp"

export const dynamic = "force-dynamic"

const bodySchema = z.object({
  initData: z.string().min(10).max(8192),
  locale: z.string().optional(),
})

/** Automatic sign-in inside the Telegram Mini App: validates initData, opens a session. */
export async function POST(request: NextRequest) {
  const env = serverEnv()
  if (!(await allowRequest(`auth:webapp:${clientIp(request.headers)}`, 60, 30))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 })
  }

  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: "bad_request" }, { status: 400 })

  const result = validateInitData(body.data.initData, env.TELEGRAM_BOT_TOKEN)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 401 })

  const locale = isLocale(body.data.locale)
    ? body.data.locale
    : localeFromTelegram(result.identity.languageCode)
  try {
    const { isNew } = await signInWithTelegramIdentity(result.identity, {
      locale,
      botCanMessage: result.identity.allowsWriteToPm,
    })
    return NextResponse.json({ ok: true, isNew })
  } catch (error) {
    console.error("[auth] mini app sign-in failed", error)
    return NextResponse.json({ error: "server_error" }, { status: 500 })
  }
}
