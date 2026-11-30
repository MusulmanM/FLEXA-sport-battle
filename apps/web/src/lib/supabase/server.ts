import "server-only"
import type { Database } from "@flexa/db"
import { createServerClient } from "@supabase/ssr"
import { createClient as createPlainClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { serverEnv } from "@/env"

/**
 * Supabase client acting AS THE SIGNED-IN USER (publishable key + session cookies).
 * RLS applies. Use this for almost everything.
 */
export async function createSupabaseServerClient() {
  const env = serverEnv()
  const cookieStore = await cookies()
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          try {
            for (const { name, value, options } of toSet) cookieStore.set(name, value, options)
          } catch {
            // Called from a Server Component: cookies are read-only there. The proxy refreshes sessions.
          }
        },
      },
    },
  )
}

/**
 * Service-role client: BYPASSES RLS. Only for trusted server code paths
 * (sign-in user provisioning, account deletion, the bot). Never import from client code.
 */
export function createSupabaseAdminClient() {
  const env = serverEnv()
  return createPlainClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
