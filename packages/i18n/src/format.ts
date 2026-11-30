import { IntlMessageFormat } from "intl-messageformat"
import type { Locale } from "./config"
import { messages, type Messages } from "./messages"

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>
}[keyof T & string]

/** Every message key, e.g. "bot.welcome". */
export type MessageKey = Leaves<Messages>

function lookup(locale: Locale, key: string): string {
  const value = key
    .split(".")
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      messages[locale],
    )
  if (typeof value !== "string") throw new Error(`Missing message "${key}" for locale "${locale}"`)
  return value
}

/**
 * Format an ICU message outside React (Telegram bot, server jobs, notifications).
 * React code uses next-intl instead.
 */
export function formatMessage(
  locale: Locale,
  key: MessageKey,
  values?: Record<string, string | number>,
): string {
  const formatter = new IntlMessageFormat(lookup(locale, key), locale)
  return String(formatter.format(values))
}
