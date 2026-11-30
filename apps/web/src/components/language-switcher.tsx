"use client"

import { localeNames, locales, type Locale } from "@flexa/i18n"
import { cn } from "@flexa/ui"
import { Languages } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { useTransition } from "react"
import { usePathname, useRouter } from "@/i18n/navigation"

/** Language is chosen before login (spec §5.1) and can be changed anywhere. */
export function LanguageSwitcher({
  className,
  onChange,
}: {
  className?: string
  /** Called after switching, e.g. to persist the choice in the profile. */
  onChange?: (locale: Locale) => void
}) {
  const t = useTranslations("language")
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()

  return (
    <label className={cn("relative inline-flex items-center gap-2", className)}>
      <Languages aria-hidden className="pointer-events-none absolute start-3 size-4 text-muted" />
      <span className="sr-only">{t("label")}</span>
      <select
        value={locale}
        disabled={pending}
        onChange={(event) => {
          const next = event.target.value as Locale
          startTransition(() => {
            router.replace(pathname, { locale: next })
            onChange?.(next)
          })
        }}
        className="h-10 appearance-none rounded-lg border border-border bg-surface-2 ps-9 pe-4 text-sm font-medium text-fg"
      >
        {locales.map((code) => (
          <option key={code} value={code}>
            {localeNames[code]}
          </option>
        ))}
      </select>
    </label>
  )
}
