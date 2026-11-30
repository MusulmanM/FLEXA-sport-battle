"use client"

import { cn, Input, Skeleton } from "@flexa/ui"
import { useQuery } from "@tanstack/react-query"
import { Check, MapPin, Search } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase/browser"

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return debounced
}

/** City search from the GeoNames dataset (server-side trigram search). */
export function CityPicker({
  countryCode,
  value,
  onSelect,
  disabled,
}: {
  countryCode: string
  value: number | null
  onSelect: (city: { id: number; name: string }) => void
  disabled?: boolean
}) {
  const t = useTranslations("onboarding")
  const locale = useLocale()
  const [query, setQuery] = useState("")
  const q = useDebounced(query.trim(), 250)

  const { data, isPending, isError } = useQuery({
    queryKey: ["cities", countryCode, q],
    queryFn: async () => {
      const { data, error } = await getSupabaseBrowserClient().rpc("search_cities", {
        p_country: countryCode,
        p_query: q,
        p_limit: 30,
      })
      if (error) throw error
      return data
    },
  })

  const displayName = (city: { name: string; names: unknown }) => {
    const names = (city.names ?? {}) as Record<string, string>
    return names[locale] ?? city.name
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="relative">
        <span className="sr-only">{t("citySearch")}</span>
        <Search
          aria-hidden
          className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-subtle"
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("citySearch")}
          className="ps-12"
          autoComplete="off"
        />
      </label>
      {isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : isError || !data?.length ? (
        <p className="px-3 py-6 text-center text-sm text-muted">{t("cityEmpty")}</p>
      ) : (
        <ul className="max-h-[50dvh] overflow-y-auto">
          {data.map((city) => {
            const selected = city.id === value
            const name = displayName(city)
            return (
              <li key={city.id}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => onSelect({ id: city.id, name })}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-start transition-colors",
                    selected ? "bg-accent/10 text-accent" : "hover:bg-surface-2",
                  )}
                >
                  <MapPin aria-hidden className="size-5 text-subtle" />
                  <span className="flex-1 font-medium">{name}</span>
                  {selected ? <Check aria-hidden className="size-5" /> : null}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
