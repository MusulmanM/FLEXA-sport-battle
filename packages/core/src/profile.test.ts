import { describe, expect, it } from "vitest"
import {
  birthYearSchema,
  isMinor,
  isOldEnough,
  minPossibleAge,
  nicknameSchema,
  validateNickname,
} from "./profile"

describe("validateNickname", () => {
  it.each([
    ["aziz_01", { ok: true, value: "aziz_01" }],
    ["  @Aziz  ", { ok: true, value: "Aziz" }],
    ["ab", { ok: false, error: "too_short" }],
    ["a".repeat(21), { ok: false, error: "too_long" }],
    ["aziz bek", { ok: false, error: "invalid_chars" }],
    ["azizʻbek", { ok: false, error: "invalid_chars" }],
    ["Азиз", { ok: false, error: "invalid_chars" }],
    ["12345", { ok: false, error: "digits_only" }],
    ["___", { ok: false, error: "digits_only" }],
    ["Admin", { ok: false, error: "reserved" }],
    ["FLEXA", { ok: false, error: "reserved" }],
  ])("%s", (input, expected) => {
    expect(validateNickname(input)).toEqual(expected)
  })

  it("zod schema reports the error code as an i18n key", () => {
    const result = nicknameSchema.safeParse("ab")
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe("nickname.too_short")
  })
})

describe("age rules", () => {
  const now = new Date("2026-11-30T12:00:00Z")

  it("assumes the youngest possible age", () => {
    expect(minPossibleAge(2010, now)).toBe(15)
  })

  it("requires a certain minimum age of 13", () => {
    expect(isOldEnough(2012, now)).toBe(true) // at least 13
    expect(isOldEnough(2013, now)).toBe(false) // could still be 12
  })

  it("treats unknown or possibly-under-18 users as minors", () => {
    expect(isMinor(null, now)).toBe(true)
    expect(isMinor(2008, now)).toBe(true) // could still be 17
    expect(isMinor(2007, now)).toBe(false) // at least 18
    expect(isMinor(2009, now)).toBe(true)
  })

  it("birth year schema rejects the too young and the impossible", () => {
    const schema = birthYearSchema(now)
    expect(schema.safeParse(1995).success).toBe(true)
    expect(schema.safeParse(2014).error?.issues[0]?.message).toBe("birth_year.too_young")
    expect(schema.safeParse(1900).error?.issues[0]?.message).toBe("birth_year.invalid")
  })
})
