/**
 * Locale registry. Adding a language = add it here + add `messages/<locale>.json`.
 * No other code changes are needed (spec §7).
 */
export const locales = ["uz", "uz-Cyrl", "ru", "en"] as const
export type Locale = (typeof locales)[number]

export const defaultLocale: Locale = "uz"

/** Right-to-left locales (Arabic etc. later). Layout uses CSS logical properties. */
export const rtlLocales: readonly Locale[] = []

/** Language names in their own language, for the language picker. */
export const localeNames: Readonly<Record<Locale, string>> = {
  uz: "Oʻzbekcha",
  "uz-Cyrl": "Ўзбекча",
  ru: "Русский",
  en: "English",
}

export function isLocale(value: string | null | undefined): value is Locale {
  return !!value && (locales as readonly string[]).includes(value)
}

export function localeDirection(locale: Locale): "ltr" | "rtl" {
  return rtlLocales.includes(locale) ? "rtl" : "ltr"
}

/**
 * Map a Telegram `language_code` (IETF tag such as "uz", "ru", "en-US") to our locale.
 * Telegram does not distinguish Uzbek scripts, so Uzbek maps to Latin (the default).
 */
export function localeFromTelegram(languageCode: string | null | undefined): Locale {
  if (!languageCode) return defaultLocale
  const tag = languageCode.toLowerCase()
  if (tag.startsWith("uz")) return tag.includes("cyrl") ? "uz-Cyrl" : "uz"
  if (tag.startsWith("ru")) return "ru"
  if (tag.startsWith("en")) return "en"
  return defaultLocale
}

/** Telegram Bot API `language_code` values used for per-language bot commands/descriptions. */
export const telegramLanguageCodes: Readonly<Partial<Record<Locale, string>>> = {
  uz: "uz",
  ru: "ru",
  en: "en",
}
