import { z } from "zod"

/** Minimum age to use FLEXA (see spec §9). */
export const MIN_AGE = 13
/** Users below this age get safer defaults: no calorie deficit, anonymous on the map, no DMs from strangers. */
export const ADULT_AGE = 18

export const NICKNAME_MIN = 3
export const NICKNAME_MAX = 20

const RESERVED_NICKNAMES = new Set([
  "admin",
  "administrator",
  "flexa",
  "flexa_official",
  "support",
  "help",
  "moderator",
  "mod",
  "system",
  "telegram",
  "root",
  "null",
  "undefined",
  "me",
])

/**
 * Validation issues are returned as stable codes, never as text.
 * The UI maps them to i18n keys (`errors.<code>`).
 */
export type NicknameError = "too_short" | "too_long" | "invalid_chars" | "reserved" | "digits_only"

export function normalizeNickname(raw: string): string {
  return raw.trim().replace(/^@+/, "")
}

export function validateNickname(
  raw: string,
): { ok: true; value: string } | { ok: false; error: NicknameError } {
  const value = normalizeNickname(raw)
  if (value.length < NICKNAME_MIN) return { ok: false, error: "too_short" }
  if (value.length > NICKNAME_MAX) return { ok: false, error: "too_long" }
  if (!/^[A-Za-z0-9_]+$/.test(value)) return { ok: false, error: "invalid_chars" }
  if (/^[0-9_]+$/.test(value)) return { ok: false, error: "digits_only" }
  if (RESERVED_NICKNAMES.has(value.toLowerCase())) return { ok: false, error: "reserved" }
  return { ok: true, value }
}

export const nicknameSchema = z.string().transform((raw, ctx) => {
  const result = validateNickname(raw)
  if (!result.ok) {
    ctx.addIssue({ code: "custom", message: `nickname.${result.error}` })
    return z.NEVER
  }
  return result.value
})

export const GOALS = ["lose_fat", "get_stronger", "endurance", "stay_healthy"] as const
export type Goal = (typeof GOALS)[number]

export const FITNESS_LEVELS = ["beginner", "intermediate", "advanced"] as const
export type FitnessLevel = (typeof FITNESS_LEVELS)[number]

export const UNIT_SYSTEMS = ["metric", "imperial"] as const
export type UnitSystem = (typeof UNIT_SYSTEMS)[number]

/**
 * We only store the birth year, so the exact age is unknown by up to one year.
 * For safety rules we always assume the YOUNGEST possible age.
 */
export function minPossibleAge(birthYear: number, now: Date = new Date()): number {
  return now.getUTCFullYear() - birthYear - 1
}

/** Eligible when the user is certainly at least MIN_AGE. */
export function isOldEnough(birthYear: number, now: Date = new Date()): boolean {
  return minPossibleAge(birthYear, now) >= MIN_AGE
}

/** Treat unknown age as a minor: the safe default (spec §9). */
export function isMinor(birthYear: number | null | undefined, now: Date = new Date()): boolean {
  if (birthYear == null) return true
  return minPossibleAge(birthYear, now) < ADULT_AGE
}

export function birthYearSchema(now: Date = new Date()) {
  const year = now.getUTCFullYear()
  return z
    .number()
    .int()
    .min(year - 100, { message: "birth_year.invalid" })
    .max(year, { message: "birth_year.invalid" })
    .refine((y) => isOldEnough(y, now), { message: "birth_year.too_young" })
}
