import { getMessages } from "@flexa/i18n"
import { hasLocale } from "next-intl"
import { getRequestConfig } from "next-intl/server"
import { routing } from "./routing"

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale
  return {
    locale,
    messages: getMessages(locale),
    // Times are shown in the user's zone; server rendering falls back to Tashkent.
    timeZone: "Asia/Tashkent",
  }
})
