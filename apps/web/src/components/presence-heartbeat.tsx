"use client"

import { useEffect } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase/browser"

const INTERVAL_MS = 60_000

/** Marks the player online while the app is visible (friends see "Online"). */
export function PresenceHeartbeat() {
  useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    const beat = () => {
      if (document.visibilityState === "visible") {
        void supabase.rpc("touch_presence", { p_activity: "online" })
      }
    }
    beat()
    const timer = window.setInterval(beat, INTERVAL_MS)
    document.addEventListener("visibilitychange", beat)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", beat)
    }
  }, [])
  return null
}
