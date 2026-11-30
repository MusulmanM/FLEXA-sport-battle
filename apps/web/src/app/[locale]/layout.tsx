import { localeDirection, locales } from "@flexa/i18n"
import type { Metadata, Viewport } from "next"
import { hasLocale, NextIntlClientProvider } from "next-intl"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { routing } from "@/i18n/routing"
import { publicEnv } from "@/env.public"
import { displayFont, sansFont } from "../fonts"
import { Providers } from "../providers"
import "../globals.css"
import { localeFrom } from "@/i18n/params"

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const locale = await localeFrom(params)
  const t = await getTranslations({ locale, namespace: "meta" })
  return {
    metadataBase: new URL(publicEnv.appUrl),
    title: { default: t("title"), template: `%s · FLEXA` },
    description: t("description"),
    applicationName: "FLEXA",
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: "FLEXA", statusBarStyle: "black-translucent" },
    formatDetection: { telephone: false },
    alternates: {
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])),
    },
    openGraph: {
      title: t("title"),
      description: t("description"),
      siteName: "FLEXA",
      type: "website",
    },
  }
}

export const viewport: Viewport = {
  themeColor: "#0b0f14",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const t = await getTranslations("a11y")
  // Reading the nonce makes every page dynamic, which the per-request CSP requires.
  const nonce = (await headers()).get("x-nonce") ?? undefined

  return (
    <html
      lang={locale}
      dir={localeDirection(locale)}
      className={`${displayFont.variable} ${sansFont.variable}`}
      suppressHydrationWarning
    >
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
        >
          {t("skipToContent")}
        </a>
        <NextIntlClientProvider>
          <Providers nonce={nonce}>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
