import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"
import { defineConfig } from "eslint/config"
import base from "../../eslint.config.mjs"

export default defineConfig(base, nextVitals, nextTs, {
  settings: { next: { rootDir: import.meta.dirname } },
  rules: {
    // Telegram avatars are external, short-lived URLs with an initials fallback (see @flexa/ui Avatar).
    "@next/next/no-img-element": "off",
  },
})
