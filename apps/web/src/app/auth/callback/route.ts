import { defaultLocale, isLocale } from "@flexa/i18n"
import { NextResponse, type NextRequest } from "next/server"
import { serverEnv } from "@/env"
import { FLOW_COOKIE, openFlow } from "@/lib/auth/flow-cookie"
import { allowRequest, clientIp, signInWithTelegramIdentity } from "@/lib/auth/provision"
import { exchangeCode, verifyIdToken } from "@/lib/auth/telegram-oidc"

export const dynamic = "force-dynamic"

/**
 * Telegram redirects here (register `<APP_URL>/auth/callback` in @BotFather → Login Widget → Allowed URLs).
 * Verifies state, exchanges the code with PKCE, verifies the id_token, then opens a Supabase session.
 */
export async function GET(request: NextRequest) {
  const env = serverEnv()
  const flow = await openFlow(request.cookies.get(FLOW_COOKIE)?.value, env.AUTH_SECRET)
  const locale = flow && isLocale(flow.locale) ? flow.locale : defaultLocale

  const fail = (error: "cancelled" | "expired" | "invalid" | "generic") => {
    const url = new URL(`/${locale}/login`, env.APP_URL)
    url.searchParams.set("error", error)
    const response = NextResponse.redirect(url)
    response.cookies.delete(FLOW_COOKIE)
    return response
  }

  const params = request.nextUrl.searchParams
  if (params.get("error")) return fail("cancelled")
  if (!flow) return fail("expired")

  const code = params.get("code")
  const state = params.get("state")
  if (!code || !state || state !== flow.state) return fail("invalid")

  if (!(await allowRequest(`auth:callback:${clientIp(request.headers)}`, 60, 20)))
    return fail("generic")

  try {
    const idToken = await exchangeCode({
      clientId: env.TELEGRAM_CLIENT_ID,
      clientSecret: env.TELEGRAM_CLIENT_SECRET ?? "",
      code,
      redirectUri: new URL("/auth/callback", env.APP_URL).toString(),
      codeVerifier: flow.verifier,
    })
    const identity = await verifyIdToken(idToken, {
      clientId: env.TELEGRAM_CLIENT_ID,
      nonce: flow.nonce,
    })
    // telegram:bot_access was requested, so the bot may message this user.
    await signInWithTelegramIdentity(identity, { locale, botCanMessage: true })
  } catch (error) {
    console.error("[auth] telegram callback failed", error)
    return fail("invalid")
  }

  const response = NextResponse.redirect(new URL(flow.next, env.APP_URL))
  response.cookies.delete(FLOW_COOKIE)
  return response
}
