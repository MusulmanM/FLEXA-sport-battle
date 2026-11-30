import { defaultLocale, isLocale } from "@flexa/i18n"
import { NextResponse, type NextRequest } from "next/server"
import { MissingConfigError, serverEnv } from "@/env"
import { FLOW_COOKIE, FLOW_TTL_SECONDS, safeNextPath, sealFlow } from "@/lib/auth/flow-cookie"
import { allowRequest, clientIp } from "@/lib/auth/provision"
import { buildAuthorizeUrl, pkceChallenge, randomToken } from "@/lib/auth/telegram-oidc"

export const dynamic = "force-dynamic"

/** Starts Telegram OIDC sign-in: PKCE + state + nonce, then redirects to oauth.telegram.org. */
export async function GET(request: NextRequest) {
  const localeParam = request.nextUrl.searchParams.get("locale")
  const locale = isLocale(localeParam) ? localeParam : defaultLocale
  const loginUrl = new URL(`/${locale}/login`, request.url)

  let env
  try {
    env = serverEnv()
  } catch (error) {
    if (error instanceof MissingConfigError) {
      loginUrl.searchParams.set("error", "unavailable")
      return NextResponse.redirect(loginUrl)
    }
    throw error
  }
  if (!env.TELEGRAM_CLIENT_SECRET) {
    loginUrl.searchParams.set("error", "unavailable")
    return NextResponse.redirect(loginUrl)
  }

  if (!(await allowRequest(`auth:start:${clientIp(request.headers)}`, 60, 20))) {
    loginUrl.searchParams.set("error", "generic")
    return NextResponse.redirect(loginUrl)
  }

  const state = randomToken()
  const nonce = randomToken()
  const verifier = randomToken(48)
  const next = safeNextPath(request.nextUrl.searchParams.get("next"), `/${locale}/home`)

  const authorizeUrl = buildAuthorizeUrl({
    clientId: env.TELEGRAM_CLIENT_ID,
    redirectUri: new URL("/auth/callback", env.APP_URL).toString(),
    state,
    nonce,
    codeChallenge: await pkceChallenge(verifier),
  })

  const response = NextResponse.redirect(authorizeUrl)
  response.cookies.set(
    FLOW_COOKIE,
    await sealFlow({ state, nonce, verifier, locale, next }, env.AUTH_SECRET),
    {
      httpOnly: true,
      secure: env.APP_URL.startsWith("https://"),
      sameSite: "lax",
      path: "/",
      maxAge: FLOW_TTL_SECONDS,
    },
  )
  return response
}
