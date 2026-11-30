import { defaultLocale, isLocale } from "@flexa/i18n"
import { NextResponse, type NextRequest } from "next/server"
import { hasSupabase } from "@/env"
import { createSupabaseServerClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null)
  const raw = form?.get("locale")
  const locale = typeof raw === "string" && isLocale(raw) ? raw : defaultLocale
  if (hasSupabase()) {
    const supabase = await createSupabaseServerClient()
    await supabase.auth.signOut()
  }
  return NextResponse.redirect(new URL(`/${locale}`, request.url), { status: 303 })
}
