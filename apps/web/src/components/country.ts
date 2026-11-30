/** Localized country name via the platform's CLDR data (no hand-typed country lists). */
export function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale, "en"], { type: "region" }).of(code) ?? code
  } catch {
    return code
  }
}

/** Regional-indicator emoji flag (openly available, no artwork licensing). */
export function countryFlag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "🏳️"
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
}
