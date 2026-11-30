"use client"

import type { Database } from "@flexa/db"
import { createBrowserClient } from "@supabase/ssr"
import { publicEnv } from "@/env.public"

let client: ReturnType<typeof createBrowserClient<Database>> | undefined

/** Browser client (publishable key + session cookies). RLS applies. */
export function getSupabaseBrowserClient() {
  client ??= createBrowserClient<Database>(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey)
  return client
}
