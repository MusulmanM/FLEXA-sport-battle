import path from "node:path"
import { fileURLToPath } from "node:url"
import { loadEnvConfig } from "@next/env"
import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, "../..")

// One .env.local for the whole monorepo (web, bot, scripts).
loadEnvConfig(repoRoot)

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts")

/**
 * Static security headers. The Content-Security-Policy (with a per-request nonce)
 * is set in src/proxy.ts.
 */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Telegram's login popup needs same-origin-allow-popups (spec §5.1), never same-origin.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  {
    key: "Permissions-Policy",
    // Camera and GPS are used by later phases on our own origin only.
    value:
      "camera=(self), geolocation=(self), microphone=(), payment=(), usb=(), interest-cohort=()",
  },
]

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: repoRoot,
  transpilePackages: ["@flexa/core", "@flexa/i18n", "@flexa/ui", "@flexa/db", "@flexa/bot"],
  typedRoutes: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ]
  },
}

export default withNextIntl(nextConfig)
