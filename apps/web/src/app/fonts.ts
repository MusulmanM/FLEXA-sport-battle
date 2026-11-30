import { Inter, Oswald } from "next/font/google"

/**
 * Self-hosted at build time by next/font (no request to Google at runtime).
 * Both cover Latin Extended (Uzbek oʻ gʻ with U+02BB) and Cyrillic (ў қ ғ ҳ).
 * Arabic will be added with Noto Sans Arabic when an RTL locale launches.
 */
export const displayFont = Oswald({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["500", "600", "700"],
  variable: "--font-display-face",
  display: "swap",
})

export const sansFont = Inter({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-sans-face",
  display: "swap",
})
