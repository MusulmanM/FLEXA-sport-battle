import { defaultLocale, isLocale } from "@flexa/i18n"
import { NextResponse, type NextRequest } from "next/server"
import { MissingConfigError, serverEnv } from "@/env"
import { safeNextPath } from "@/lib/auth/flow-cookie"
import { allowRequest, clientIp } from "@/lib/auth/provision"
import { createSupabaseServerClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

/**
 * Google sign-in through Supabase Auth's built-in Google provider (PKCE).
 * The provider and its Google OAuth client are configured in the Supabase dashboard.
 */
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

  if (!(await allowRequest(`auth:google:${clientIp(request.headers)}`, 60, 20))) {
    loginUrl.searchParams.set("error", "generic")
    return NextResponse.redirect(loginUrl)
  }

  const callback = new URL("/auth/oauth-callback", env.APP_URL)
  callback.searchParams.set(
    "next",
    safeNextPath(request.nextUrl.searchParams.get("next"), `/${locale}/home`),
  )
  callback.searchParams.set("locale", locale)

  // The SSR client stores the PKCE verifier in a cookie that the callback reads back.
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callback.toString(),
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  })
  if (error || !data.url) {
    console.error("[auth] google start failed", error?.message)
    loginUrl.searchParams.set("error", "unavailable")
    return NextResponse.redirect(loginUrl)
  }
  return NextResponse.redirect(data.url)
}
