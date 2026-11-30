"use server"

import { isFriendCode, normalizeFriendCode, normalizeNickname } from "@flexa/core"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { fail, type ActionResult } from "@/features/action-result"
import { requireUser } from "@/lib/auth/require-user"

const uuid = z.uuid()

type Outcome = ActionResult<{ result: string }>

function done(result: string): Outcome {
  revalidatePath("/", "layout")
  return { ok: true, data: { result } }
}

export async function sendFriendRequestByUsername(raw: string): Promise<Outcome> {
  const username = normalizeNickname(raw)
  if (username.length < 3 || username.length > 20) return done("not_found")
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc("send_friend_request_by_username", {
    p_username: username,
  })
  return error ? fail("generic") : done(data)
}

export async function sendFriendRequestByCode(raw: string): Promise<Outcome> {
  const code = normalizeFriendCode(raw)
  if (!isFriendCode(code)) return done("not_found")
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc("send_friend_request_by_code", { p_code: code })
  return error ? fail("generic") : done(data)
}

export async function sendFriendRequest(userId: string): Promise<Outcome> {
  if (!uuid.safeParse(userId).success) return fail("generic")
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc("send_friend_request", { p_target: userId })
  return error ? fail("generic") : done(data)
}

export async function respondToFriendRequest(requestId: string, accept: boolean): Promise<Outcome> {
  if (!uuid.safeParse(requestId).success) return fail("generic")
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc("respond_friend_request", {
    p_request: requestId,
    p_accept: accept === true,
  })
  return error ? fail("generic") : done(data)
}

export async function cancelFriendRequest(requestId: string): Promise<Outcome> {
  if (!uuid.safeParse(requestId).success) return fail("generic")
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc("cancel_friend_request", { p_request: requestId })
  return error ? fail("generic") : done(data)
}

export async function removeFriend(userId: string): Promise<Outcome> {
  if (!uuid.safeParse(userId).success) return fail("generic")
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc("remove_friend", { p_friend: userId })
  return error ? fail("generic") : done(data)
}

export async function blockUser(userId: string): Promise<Outcome> {
  if (!uuid.safeParse(userId).success) return fail("generic")
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc("block_user", { p_user: userId })
  return error ? fail("generic") : done(data)
}
