import "server-only"
import type { Tables } from "@flexa/db"
import { cache } from "react"
import { hasSupabase } from "@/env"
import { createSupabaseServerClient } from "@/lib/supabase/server"

export type CurrentUser = {
  id: string
  profile: Tables<"profiles">
  private: Tables<"profile_private">
}

/**
 * The signed-in user with both profile parts, or null. Cached per request.
 * Uses getUser() (verified with the auth server), not just the cookie.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!hasSupabase()) return null
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const [profile, priv] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("profile_private").select("*").eq("id", user.id).maybeSingle(),
  ])
  if (!profile.data || !priv.data) return null
  return { id: user.id, profile: profile.data, private: priv.data }
})

/** Onboarding is done once the flow was finished with a country (everything else is skippable, spec §5.1). */
export function isOnboarded(user: CurrentUser): boolean {
  return !!user.private.onboarded_at && !!user.profile.country_code
}
