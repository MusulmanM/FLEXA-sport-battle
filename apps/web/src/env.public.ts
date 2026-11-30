/**
 * Public (client-safe) configuration. Next.js inlines NEXT_PUBLIC_* at build time,
 * so each one must be referenced literally here.
 */
export const publicEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabasePublishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  botUsername: process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "",
  version: process.env.NEXT_PUBLIC_APP_VERSION ?? "0.1.0",
} as const
