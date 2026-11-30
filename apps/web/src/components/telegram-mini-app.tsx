"use client"

import { useLocale } from "next-intl"
import { useEffect } from "react"

const SIGNED_IN_FLAG = "flexa:tg-signed-in"

type TelegramWebApp = { ready: () => void; expand: () => void; initData: string }
declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp }
  }
}

/** Telegram passes launch params in the URL hash: #tgWebAppData=<initData>&tgWebAppVersion=… */
function initDataFromHash(): string | null {
  if (typeof window === "undefined" || !window.location.hash.includes("tgWebAppData")) return null
  return new URLSearchParams(window.location.hash.slice(1)).get("tgWebAppData")
}

/**
 * Inside the Telegram Mini App: load Telegram's script (only there), expand the view and
 * sign the user in automatically by sending initData to the server for validation.
 */
export function TelegramMiniApp() {
  const locale = useLocale()

  useEffect(() => {
    const initData = initDataFromHash()
    if (!initData) return

    const script = document.createElement("script")
    script.src = "https://telegram.org/js/telegram-web-app.js"
    script.async = true
    script.onload = () => {
      window.Telegram?.WebApp?.ready()
      window.Telegram?.WebApp?.expand()
    }
    document.head.appendChild(script)

    // One automatic sign-in per Telegram session; the server sets the session cookies.
    if (sessionStorage.getItem(SIGNED_IN_FLAG)) return
    fetch("/api/auth/telegram/webapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ initData, locale }),
    })
      .then((response) => {
        if (!response.ok) return
        try {
          sessionStorage.setItem(SIGNED_IN_FLAG, "1")
        } catch {
          // Storage can be unavailable in some webviews; signing in again is harmless.
        }
        // Stay on deep-linked pages (e.g. /uz/add/CODE); the landing page goes to home.
        const { pathname, search } = window.location
        const isLanding = pathname === "/" || pathname === `/${locale}`
        window.location.replace(isLanding ? `/${locale}/home` : `${pathname}${search}`)
      })
      .catch(() => undefined)
  }, [locale])

  return null
}
