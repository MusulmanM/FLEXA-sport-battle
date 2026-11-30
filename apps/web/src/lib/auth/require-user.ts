import "server-only"
import { createSupabaseServerClient } from "@/lib/supabase/server"

export class UnauthorizedError extends Error {
  constructor() {
    super("unauthorized")
  }
}

/** For server actions and route handlers: the RLS-bound client plus the verified user id. */
export async function requireUser() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new UnauthorizedError()
  return { supabase, userId: user.id }
}
