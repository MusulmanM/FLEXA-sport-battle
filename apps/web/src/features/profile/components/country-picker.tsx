"use client"

import { COUNTRY_CODES, SUGGESTED_COUNTRIES } from "@flexa/core"
import { cn, Input } from "@flexa/ui"
import { Check, Search } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { useMemo, useState } from "react"
import { countryFlag, countryName } from "@/components/country"

export function CountryPicker({
  value,
  onSelect,
  disabled,
}: {
  value: string | null
  onSelect: (code: string) => void
  disabled?: boolean
}) {
  const t = useTranslations("onboarding")
  const locale = useLocale()
  const [query, setQuery] = useState("")

  const all = useMemo(() => {
    const collator = new Intl.Collator(locale)
    return COUNTRY_CODES.map((code) => ({ code, name: countryName(code, locale) })).sort((a, b) =>
      collator.compare(a.name, b.name),
    )
  }, [locale])

  const q = query.trim().toLocaleLowerCase(locale)
  const filtered = q
    ? all.filter((c) => c.name.toLocaleLowerCase(locale).includes(q) || c.code.toLowerCase() === q)
    : all
  const suggested = q
    ? []
    : SUGGESTED_COUNTRIES.map((code) => ({ code, name: countryName(code, locale) }))

  const row = (c: { code: string; name: string }) => {
    const selected = c.code === value
    return (
      <li key={c.code}>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={selected}
          onClick={() => onSelect(c.code)}
          className={cn(
            "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-start transition-colors",
            selected ? "bg-accent/10 text-accent" : "hover:bg-surface-2",
          )}
        >
          <span aria-hidden className="text-2xl leading-none">
            {countryFlag(c.code)}
          </span>
          <span className="flex-1 font-medium">{c.name}</span>
          {selected ? <Check aria-hidden className="size-5" /> : null}
        </button>
      </li>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="relative">
        <span className="sr-only">{t("countrySearch")}</span>
        <Search
          aria-hidden
          className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-subtle"
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("countrySearch")}
          className="ps-12"
          autoComplete="off"
        />
      </label>
      {suggested.length ? (
        <section>
          <h3 className="px-3 pb-1 text-xs font-semibold tracking-wider text-subtle uppercase">
            {t("suggested")}
          </h3>
          <ul>{suggested.map(row)}</ul>
        </section>
      ) : null}
      <section>
        {!q ? (
          <h3 className="px-3 pb-1 text-xs font-semibold tracking-wider text-subtle uppercase">
            {t("allCountries")}
          </h3>
        ) : null}
        <ul className="max-h-[50dvh] overflow-y-auto">{filtered.map(row)}</ul>
      </section>
    </div>
  )
}
