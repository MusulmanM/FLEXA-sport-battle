/**
 * Content-Security-Policy with a per-request nonce (Next.js applies it to its own scripts).
 * - telegram.org: the Mini App script, loaded only inside Telegram.
 * - Supabase: REST + Realtime (wss).
 * - Telegram avatars come from t.me / telegram CDN.
 * - frame-ancestors: Telegram Web embeds Mini Apps in an iframe.
 */
export function buildCsp(nonce: string, options: { dev: boolean; supabaseUrl?: string }): string {
  const supabase = options.supabaseUrl ? new URL(options.supabaseUrl) : null
  const connect = ["'self'"]
  if (supabase) connect.push(supabase.origin, `wss://${supabase.host}`)
  if (options.dev) connect.push("ws:")

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      "https://telegram.org",
      ...(options.dev ? ["'unsafe-eval'"] : []),
    ],
    // Inline style attributes are needed by animation and positioning libraries.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      "https://t.me",
      "https://*.telegram.org",
      "https://*.telesco.pe",
    ],
    "font-src": ["'self'"],
    "connect-src": connect,
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'", "https://oauth.telegram.org"],
    "frame-ancestors": ["'self'", "https://web.telegram.org"],
  }

  const parts = Object.entries(directives).map(([key, values]) => `${key} ${values.join(" ")}`)
  if (!options.dev) parts.push("upgrade-insecure-requests")
  return parts.join("; ")
}

export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes))
}
