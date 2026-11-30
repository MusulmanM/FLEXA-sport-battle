import { defaultLocale, isLocale, type Locale } from "@flexa/i18n"

/**
 * Next.js types route params as plain strings. The [locale] layout already rejects
 * unknown locales (notFound), so this only narrows the type safely.
 */
export async function localeFrom(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params
  return isLocale(locale) ? locale : defaultLocale
}
