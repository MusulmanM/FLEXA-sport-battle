import { defaultLocale, locales } from "@flexa/i18n"
import { defineRouting } from "next-intl/routing"

export const routing = defineRouting({
  locales,
  defaultLocale,
  // Locale always in the URL (/uz, /ru, /en …) — spec §4.
  localePrefix: "always",
  localeCookie: { name: "NEXT_LOCALE", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" },
})
