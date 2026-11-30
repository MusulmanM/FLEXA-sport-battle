import { parse } from "@formatjs/icu-messageformat-parser"
import { describe, expect, it } from "vitest"
import { defaultLocale, isLocale, localeFromTelegram, locales } from "./config"
import { formatMessage } from "./format"
import { messages } from "./messages"

function flatten(node: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === "string") out[path] = value
    else Object.assign(out, flatten(value, path))
  }
  return out
}

const reference = flatten(messages.en)

describe.each(locales)("messages/%s.json", (locale) => {
  const flat = flatten(messages[locale])

  it("has exactly the same keys as English", () => {
    expect(Object.keys(flat).sort()).toEqual(Object.keys(reference).sort())
  })

  it("has no empty strings", () => {
    for (const [key, value] of Object.entries(flat)) expect(value.trim(), key).not.toBe("")
  })

  it("uses valid ICU syntax", () => {
    for (const [key, value] of Object.entries(flat)) {
      expect(() => parse(value), key).not.toThrow()
    }
  })

  it("uses the same placeholders as English", () => {
    const vars = (s: string) => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort()
    for (const [key, value] of Object.entries(flat)) {
      expect(new Set(vars(value)), key).toEqual(new Set(vars(reference[key]!)))
    }
  })
})

describe("Uzbek Latin orthography", () => {
  it("writes oʻ and gʻ with U+02BB, not an ASCII apostrophe", () => {
    for (const [key, value] of Object.entries(flatten(messages.uz))) {
      expect(value, key).not.toMatch(/[oOgG]['‘’`]/)
    }
  })
})

describe("locale helpers", () => {
  it("maps Telegram language codes", () => {
    expect(localeFromTelegram("uz")).toBe("uz")
    expect(localeFromTelegram("ru")).toBe("ru")
    expect(localeFromTelegram("en-US")).toBe("en")
    expect(localeFromTelegram("de")).toBe(defaultLocale)
    expect(localeFromTelegram(undefined)).toBe(defaultLocale)
  })

  it("validates locales", () => {
    expect(isLocale("uz-Cyrl")).toBe(true)
    expect(isLocale("fr")).toBe(false)
  })

  it("formats plurals per language", () => {
    expect(formatMessage("ru", "profile.friendsCount", { count: 1 })).toBe("1 друг")
    expect(formatMessage("ru", "profile.friendsCount", { count: 3 })).toBe("3 друга")
    expect(formatMessage("ru", "profile.friendsCount", { count: 5 })).toBe("5 друзей")
    expect(formatMessage("uz", "profile.friendsCount", { count: 5 })).toBe("5 doʻst")
    expect(formatMessage("en", "bot.welcomeBack", { name: "Aziz" })).toContain("Aziz")
  })
})
