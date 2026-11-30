import { defaultLocale, isLocale } from "@flexa/i18n"
import { NextResponse, type NextRequest } from "next/server"
import { serverEnv } from "@/env"
import { safeNextPath } from "@/lib/auth/flow-cookie"
import { createSupabaseServerClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

/**
 * Return URL for Supabase OAuth providers (Google). Register it in Supabase →
 * Authentication → URL Configuration → Redirect URLs: `<APP_URL>/auth/oauth-callback`.
 */
export async function GET(request: NextRequest) {
  const env = serverEnv()
  const params = request.nextUrl.searchParams
  const localeParam = params.get("locale")
  const locale = isLocale(localeParam) ? localeParam : defaultLocale

  const fail = (error: "cancelled" | "invalid") => {
    const url = new URL(`/${locale}/login`, env.APP_URL)
    url.searchParams.set("error", error)
    return NextResponse.redirect(url)
  }

  if (params.get("error")) return fail("cancelled")
  const code = params.get("code")
  if (!code) return fail("invalid")

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error || !data.user) {
    console.error("[auth] oauth callback failed", error?.message)
    return fail("invalid")
  }

  // New Google players start in the language they signed in with (the profile is created by a DB trigger).
  await supabase
    .from("profile_private")
    .update({ locale })
    .eq("id", data.user.id)
    .is("onboarded_at", null)

  return NextResponse.redirect(
    new URL(safeNextPath(params.get("next"), `/${locale}/home`), env.APP_URL),
  )
}
