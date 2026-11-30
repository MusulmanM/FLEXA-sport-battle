import { describe, expect, it } from "vitest"
import { COUNTRY_CODES, isCountryCode } from "./countries"
import {
  buildFriendInviteLinks,
  isFriendCode,
  normalizeFriendCode,
  orderPair,
  parseStartPayload,
  presenceStatus,
} from "./friends"

describe("friend codes", () => {
  it("normalizes case, spaces and dashes", () => {
    expect(normalizeFriendCode(" ab3d-ef9h ")).toBe("AB3DEF9H")
    expect(isFriendCode("ab3d-ef9h")).toBe(true)
  })

  it("rejects look-alike characters and wrong lengths", () => {
    expect(isFriendCode("AB0DEF9H")).toBe(false) // zero
    expect(isFriendCode("AB1DEF9H")).toBe(false) // one
    expect(isFriendCode("ABODEF9H")).toBe(false) // letter O
    expect(isFriendCode("AB3DEF9")).toBe(false)
  })
})

describe("orderPair", () => {
  it("orders ids and rejects self-pairs", () => {
    expect(orderPair("b", "a")).toEqual(["a", "b"])
    expect(orderPair("a", "b")).toEqual(["a", "b"])
    expect(() => orderPair("a", "a")).toThrow()
  })
})

describe("parseStartPayload", () => {
  it("parses friend and referral payloads", () => {
    expect(parseStartPayload("f_AB3DEF9H")).toEqual({ type: "friend", code: "AB3DEF9H" })
    expect(parseStartPayload("ref_ab3def9h")).toEqual({ type: "ref", code: "AB3DEF9H" })
  })

  it("ignores anything else", () => {
    expect(parseStartPayload(undefined)).toEqual({ type: "none" })
    expect(parseStartPayload("f_bad")).toEqual({ type: "none" })
    expect(parseStartPayload("hello world")).toEqual({ type: "none" })
    expect(parseStartPayload("x".repeat(65))).toEqual({ type: "none" })
  })
})

describe("buildFriendInviteLinks", () => {
  it("builds a bot deep link and a web link", () => {
    expect(
      buildFriendInviteLinks({
        botUsername: "flexa_bot",
        siteUrl: "https://flexa.uz/",
        locale: "uz",
        code: "AB3DEF9H",
      }),
    ).toEqual({
      telegram: "https://t.me/flexa_bot?start=f_AB3DEF9H",
      web: "https://flexa.uz/uz/add/AB3DEF9H",
    })
  })
})

describe("presenceStatus", () => {
  const now = new Date("2026-11-30T12:00:00Z")
  it("is offline when not seen recently", () => {
    expect(presenceStatus(null, null, now)).toBe("offline")
    expect(presenceStatus("2026-11-30T11:57:00Z", "online", now)).toBe("offline")
  })
  it("reports the activity when seen recently", () => {
    expect(presenceStatus("2026-11-30T11:59:30Z", null, now)).toBe("online")
    expect(presenceStatus("2026-11-30T11:59:30Z", "training", now)).toBe("training")
  })
})

describe("countries", () => {
  it("has every officially assigned ISO 3166-1 code exactly once", () => {
    expect(COUNTRY_CODES).toHaveLength(249)
    expect(new Set(COUNTRY_CODES).size).toBe(249)
    expect(isCountryCode("UZ")).toBe(true)
    expect(isCountryCode("XX")).toBe(false)
  })
})
