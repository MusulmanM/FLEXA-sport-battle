import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose"
import { z } from "zod"

/**
 * Telegram Login via OpenID Connect (Authorization Code Flow + PKCE).
 * Docs: https://core.telegram.org/bots/telegram-login
 * Discovery: https://oauth.telegram.org/.well-known/openid-configuration
 */
export const TELEGRAM_ISSUER = "https://oauth.telegram.org"
export const TELEGRAM_AUTHORIZE_URL = "https://oauth.telegram.org/auth"
export const TELEGRAM_TOKEN_URL = "https://oauth.telegram.org/token"
export const TELEGRAM_JWKS_URL = "https://oauth.telegram.org/.well-known/jwks.json"

/** openid + profile; telegram:bot_access lets our bot message the user. No phone number. */
export const TELEGRAM_SCOPES = ["openid", "profile", "telegram:bot_access"] as const

const jwks = createRemoteJWKSet(new URL(TELEGRAM_JWKS_URL))

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}

export function randomToken(byteLength = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(byteLength)))
}

export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))
  return base64url(new Uint8Array(digest))
}

export function buildAuthorizeUrl(params: {
  clientId: string
  redirectUri: string
  state: string
  nonce: string
  codeChallenge: string
}): string {
  const url = new URL(TELEGRAM_AUTHORIZE_URL)
  url.searchParams.set("client_id", params.clientId)
  url.searchParams.set("redirect_uri", params.redirectUri)
  url.searchParams.set("response_type", "code")
  url.searchParams.set("scope", TELEGRAM_SCOPES.join(" "))
  url.searchParams.set("state", params.state)
  url.searchParams.set("nonce", params.nonce)
  url.searchParams.set("code_challenge", params.codeChallenge)
  url.searchParams.set("code_challenge_method", "S256")
  return url.toString()
}

const tokenResponseSchema = z.object({ id_token: z.string().min(10) })

export async function exchangeCode(params: {
  clientId: string
  clientSecret: string
  code: string
  redirectUri: string
  codeVerifier: string
}): Promise<string> {
  const response = await fetch(TELEGRAM_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${btoa(`${params.clientId}:${params.clientSecret}`)}`,
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: params.code,
      redirect_uri: params.redirectUri,
      code_verifier: params.codeVerifier,
      client_id: params.clientId,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Telegram token endpoint returned ${response.status}`)
  return tokenResponseSchema.parse(await response.json()).id_token
}

export interface TelegramIdentity {
  telegramId: number
  name: string
  username: string | null
  pictureUrl: string | null
}

const claimsSchema = z.object({
  sub: z.string(),
  id: z.union([z.number(), z.string()]).optional(),
  name: z.string().optional(),
  given_name: z.string().optional(),
  family_name: z.string().optional(),
  preferred_username: z.string().optional(),
  picture: z.string().optional(),
  nonce: z.string().optional(),
})

export function identityFromClaims(payload: JWTPayload): TelegramIdentity {
  const claims = claimsSchema.parse(payload)
  const rawId = claims.id ?? claims.sub
  const telegramId = Number(rawId)
  if (!Number.isSafeInteger(telegramId) || telegramId <= 0)
    throw new Error("id_token has no Telegram user id")
  const name =
    claims.name ?? [claims.given_name, claims.family_name].filter(Boolean).join(" ").trim()
  return {
    telegramId,
    name: name || claims.preferred_username || "",
    username: claims.preferred_username ?? null,
    pictureUrl: claims.picture?.startsWith("https://") ? claims.picture : null,
  }
}

/**
 * Verifies signature (JWKS), issuer, audience (= bot id) and expiry.
 * PKCE already binds the code to this browser; the nonce is checked whenever Telegram echoes it.
 */
export async function verifyIdToken(
  idToken: string,
  { clientId, nonce }: { clientId: string; nonce: string },
): Promise<TelegramIdentity> {
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: TELEGRAM_ISSUER,
    audience: clientId,
    clockTolerance: 30,
  })
  if (payload.nonce !== undefined && payload.nonce !== nonce)
    throw new Error("id_token nonce mismatch")
  return identityFromClaims(payload)
}
