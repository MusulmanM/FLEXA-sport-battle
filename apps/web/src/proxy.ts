import { createServerClient } from "@supabase/ssr"
import createIntlMiddleware from "next-intl/middleware"
import { NextRequest, type NextResponse } from "next/server"
import { routing } from "./i18n/routing"
import { buildCsp, createNonce } from "./lib/csp"

const handleI18nRouting = createIntlMiddleware(routing)

/**
 * Runs before every page:
 * 1. per-request CSP nonce,
 * 2. locale negotiation + /<locale> prefix (next-intl),
 * 3. Supabase session refresh (rotated cookies are written to the response).
 * Authorization itself happens in server components / route handlers, never only here.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const nonce = createNonce()
  const csp = buildCsp(nonce, {
    dev: process.env.NODE_ENV === "development",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  })

  const headers = new Headers(request.headers)
  headers.set("x-nonce", nonce)
  headers.set("Content-Security-Policy", csp)

  const response = handleI18nRouting(new NextRequest(request, { headers }))
  response.headers.set("Content-Security-Policy", csp)

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (url && key && !response.headers.has("location")) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookies) => {
          for (const { name, value, options } of cookies) response.cookies.set(name, value, options)
        },
      },
    })
    // Validates the JWT and refreshes an expired session (writes new cookies above).
    await supabase.auth.getClaims()
  }

  return response
}

export const config = {
  // Everything except API/auth routes, Next internals, PWA files and static assets.
  matcher: [
    {
      source:
        "/((?!api|auth|_next/static|_next/image|_vercel|sw\\.js|manifest\\.webmanifest|pwa-icon|icon|apple-icon|favicon\\.ico|robots\\.txt|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|json|js|css|woff2?)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
}
