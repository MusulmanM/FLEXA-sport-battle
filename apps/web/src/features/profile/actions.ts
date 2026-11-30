"use server"

import {
  birthYearSchema,
  FITNESS_LEVELS,
  GOALS,
  isCountryCode,
  UNIT_SYSTEMS,
  validateNickname,
} from "@flexa/core"
import { isLocale } from "@flexa/i18n"
import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"
import { z } from "zod"
import { fail, ok, type ActionResult } from "@/features/action-result"
import { requireUser } from "@/lib/auth/require-user"

const PG_UNIQUE_VIOLATION = "23505"
const PG_CHECK_VIOLATION = "23514"

function refresh() {
  revalidatePath("/", "layout")
}

export async function updateCountry(code: string): Promise<ActionResult> {
  if (!isCountryCode(code)) return fail("generic")
  const { supabase, userId } = await requireUser()
  // Changing country clears the city: it must belong to the new country.
  const { error } = await supabase
    .from("profiles")
    .update({ country_code: code, city_id: null })
    .eq("id", userId)
  if (error) return fail("generic")
  refresh()
  return ok
}

export async function updateCity(cityId: number | null): Promise<ActionResult> {
  if (cityId !== null && (!Number.isSafeInteger(cityId) || cityId <= 0)) return fail("generic")
  const { supabase, userId } = await requireUser()
  const { error } = await supabase.from("profiles").update({ city_id: cityId }).eq("id", userId)
  if (error) return fail("generic")
  refresh()
  return ok
}

/** Live availability check while typing (format errors are checked on the client first). */
export async function checkNickname(raw: string): Promise<ActionResult<{ available: boolean }>> {
  const result = validateNickname(raw)
  if (!result.ok) return fail(`nickname.${result.error}`)
  const { supabase, userId } = await requireUser()
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", result.value)
    .neq("id", userId)
    .limit(1)
  if (error) return fail("generic")
  return { ok: true, data: { available: data.length === 0 } }
}

export async function updateNickname(raw: string): Promise<ActionResult> {
  const result = validateNickname(raw)
  if (!result.ok) return fail(`nickname.${result.error}`)
  const { supabase, userId } = await requireUser()
  const { error } = await supabase
    .from("profiles")
    .update({ username: result.value })
    .eq("id", userId)
  if (error?.code === PG_UNIQUE_VIOLATION) return fail("nickname.taken")
  if (error?.code === PG_CHECK_VIOLATION) return fail("nickname.invalid_chars")
  if (error) return fail("generic")
  refresh()
  return ok
}

const goalLevelSchema = z.object({
  goal: z.enum(GOALS).nullable(),
  fitnessLevel: z.enum(FITNESS_LEVELS).nullable(),
  birthYear: z.number().int().nullable(),
})

export async function updateGoalAndLevel(
  input: z.input<typeof goalLevelSchema>,
): Promise<ActionResult> {
  const parsed = goalLevelSchema.safeParse(input)
  if (!parsed.success) return fail("generic")
  const { goal, fitnessLevel, birthYear } = parsed.data
  if (birthYear !== null) {
    const year = birthYearSchema().safeParse(birthYear)
    if (!year.success) return fail(year.error.issues[0]?.message ?? "birth_year.invalid")
  }
  const { supabase, userId } = await requireUser()
  const { error } = await supabase
    .from("profile_private")
    .update({ goal, fitness_level: fitnessLevel, birth_year: birthYear })
    .eq("id", userId)
  if (error?.code === PG_CHECK_VIOLATION) return fail("birth_year.too_young")
  if (error) return fail("generic")
  refresh()
  return ok
}

export async function finishOnboarding(): Promise<ActionResult> {
  const { supabase } = await requireUser()
  const { error } = await supabase.rpc("complete_onboarding")
  if (error) return fail("generic")
  // No revalidation here: the onboarding page would redirect before the finish screen shows.
  // The client navigates to /home (dynamic) right after.
  return ok
}

export async function updateLocale(locale: string): Promise<ActionResult> {
  if (!isLocale(locale)) return fail("generic")
  const { supabase, userId } = await requireUser()
  const { error } = await supabase.from("profile_private").update({ locale }).eq("id", userId)
  if (error) return fail("generic")
  ;(await cookies()).set("NEXT_LOCALE", locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  })
  return ok
}

export async function updateUnits(units: string): Promise<ActionResult> {
  const parsed = z.enum(UNIT_SYSTEMS).safeParse(units)
  if (!parsed.success) return fail("generic")
  const { supabase, userId } = await requireUser()
  const { error } = await supabase
    .from("profile_private")
    .update({ units: parsed.data })
    .eq("id", userId)
  if (error) return fail("generic")
  refresh()
  return ok
}

export async function updateNotifications(enabled: boolean): Promise<ActionResult> {
  const { supabase, userId } = await requireUser()
  const { error } = await supabase
    .from("profile_private")
    .update({ notifications_enabled: enabled === true })
    .eq("id", userId)
  if (error) return fail("generic")
  refresh()
  return ok
}
