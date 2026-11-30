import { defaultLocale, getMessages } from "@flexa/i18n"
import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  const messages = getMessages(defaultLocale)
  return {
    id: "/",
    name: "FLEXA",
    short_name: "FLEXA",
    description: messages.meta.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0f14",
    theme_color: "#0b0f14",
    categories: ["sports", "health", "fitness", "games"],
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
