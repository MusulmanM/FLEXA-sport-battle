import { NextResponse } from "next/server"
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

/**
 * Full account deletion (spec §9). Deleting the auth user cascades to every table
 * (profiles → private data, friends, requests, blocks). Irreversible.
 */
export async function POST() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const { error } = await createSupabaseAdminClient().auth.admin.deleteUser(user.id)
  if (error) {
    console.error("[account] delete failed", error.message)
    return NextResponse.json({ error: "server_error" }, { status: 500 })
  }
  await supabase.auth.signOut()
  return NextResponse.json({ ok: true })
}
