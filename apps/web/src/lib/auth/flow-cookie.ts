import { EncryptJWT, base64url, jwtDecrypt } from "jose"
import { z } from "zod"

/**
 * Short-lived, encrypted, httpOnly cookie that carries the OIDC state, nonce and PKCE verifier
 * from /api/auth/telegram/start to /auth/callback. Nothing in it is readable by the browser.
 */
export const FLOW_COOKIE = "flexa_oidc"
export const FLOW_TTL_SECONDS = 10 * 60

const flowSchema = z.object({
  state: z.string().min(16),
  nonce: z.string().min(16),
  verifier: z.string().min(43),
  locale: z.string(),
  next: z.string().startsWith("/"),
})

export type FlowData = z.infer<typeof flowSchema>

async function key(secret: string): Promise<Uint8Array> {
  // Derive a 256-bit key from AUTH_SECRET.
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`flexa-oidc:${secret}`),
  )
  return new Uint8Array(digest)
}

export async function sealFlow(data: FlowData, secret: string): Promise<string> {
  return new EncryptJWT({ ...data })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${FLOW_TTL_SECONDS}s`)
    .encrypt(await key(secret))
}

export async function openFlow(
  token: string | undefined,
  secret: string,
): Promise<FlowData | null> {
  if (!token) return null
  try {
    const { payload } = await jwtDecrypt(token, await key(secret))
    const parsed = flowSchema.safeParse(payload)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** Only same-site relative paths are allowed as post-login destinations (no open redirects). */
export function safeNextPath(raw: string | null | undefined, fallback: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback
  try {
    const url = new URL(raw, "https://flexa.invalid")
    return url.origin === "https://flexa.invalid" ? `${url.pathname}${url.search}` : fallback
  } catch {
    return fallback
  }
}

// Re-exported for tests.
export { base64url }
