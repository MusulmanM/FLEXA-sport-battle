import { createHmac } from "node:crypto"
import { describe, expect, it } from "vitest"
import { buildCsp } from "../csp"
import { openFlow, safeNextPath, sealFlow } from "./flow-cookie"
import { buildAuthorizeUrl, identityFromClaims, pkceChallenge } from "./telegram-oidc"
import { validateInitData } from "./telegram-webapp"

const BOT_TOKEN = "123456:TEST-token-for-unit-tests-only-xxxxx"

/** Signs initData exactly like Telegram does. */
function signInitData(fields: Record<string, string>, token = BOT_TOKEN): string {
  const dataCheckString = Object.keys(fields)
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join("\n")
  const secret = createHmac("sha256", "WebAppData").update(token).digest()
  const hash = createHmac("sha256", secret).update(dataCheckString).digest("hex")
  return new URLSearchParams({ ...fields, hash }).toString()
}

const now = new Date("2026-11-30T12:00:00Z")
const authDate = String(Math.floor(now.getTime() / 1000) - 60)
const user = JSON.stringify({
  id: 1001,
  first_name: "Aziz",
  last_name: "Karimov",
  username: "aziz",
  language_code: "uz",
  photo_url: "https://t.me/i/userpic/320/aziz.jpg",
  allows_write_to_pm: true,
})

describe("validateInitData", () => {
  it("accepts correctly signed data and extracts the identity", () => {
    const initData = signInitData({ auth_date: authDate, query_id: "AAE", user, signature: "sig" })
    const result = validateInitData(initData, BOT_TOKEN, now)
    expect(result).toEqual({
      ok: true,
      identity: {
        telegramId: 1001,
        name: "Aziz Karimov",
        username: "aziz",
        pictureUrl: "https://t.me/i/userpic/320/aziz.jpg",
        languageCode: "uz",
        allowsWriteToPm: true,
      },
    })
  })

  it("rejects tampered data", () => {
    const initData = signInitData({ auth_date: authDate, user })
    const tampered = initData.replace("Aziz", "Hacker")
    expect(validateInitData(tampered, BOT_TOKEN, now)).toEqual({ ok: false, error: "bad_hash" })
  })

  it("rejects data signed with another bot token", () => {
    const initData = signInitData(
      { auth_date: authDate, user },
      "999:OTHER-token-xxxxxxxxxxxxxxxxxxxxxxxx",
    )
    expect(validateInitData(initData, BOT_TOKEN, now)).toEqual({ ok: false, error: "bad_hash" })
  })

  it("rejects stale data and missing hashes", () => {
    const old = String(Math.floor(now.getTime() / 1000) - 2 * 24 * 3600)
    expect(validateInitData(signInitData({ auth_date: old, user }), BOT_TOKEN, now)).toEqual({
      ok: false,
      error: "expired",
    })
    expect(validateInitData("auth_date=1&user=%7B%7D", BOT_TOKEN, now)).toEqual({
      ok: false,
      error: "missing_hash",
    })
  })
})

describe("OIDC helpers", () => {
  it("computes the RFC 7636 S256 challenge", async () => {
    // Test vector from RFC 7636 appendix B.
    expect(await pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    )
  })

  it("builds the authorize URL with PKCE, state, nonce and bot access scope", () => {
    const url = new URL(
      buildAuthorizeUrl({
        clientId: "9137831979",
        redirectUri: "https://flexa.uz/auth/callback",
        state: "s".repeat(43),
        nonce: "n".repeat(43),
        codeChallenge: "c".repeat(43),
      }),
    )
    expect(url.origin + url.pathname).toBe("https://oauth.telegram.org/auth")
    expect(url.searchParams.get("scope")).toBe("openid profile telegram:bot_access")
    expect(url.searchParams.get("code_challenge_method")).toBe("S256")
    expect(url.searchParams.get("response_type")).toBe("code")
    expect(url.searchParams.has("phone")).toBe(false)
  })

  it("maps id_token claims to a Telegram identity", () => {
    expect(
      identityFromClaims({
        sub: "opaque",
        id: 1001,
        name: "Aziz",
        preferred_username: "aziz",
        picture: "http://insecure/x.jpg",
      }),
    ).toEqual({ telegramId: 1001, name: "Aziz", username: "aziz", pictureUrl: null })
    expect(() => identityFromClaims({ sub: "not-a-number" })).toThrow()
  })
})

describe("flow cookie", () => {
  const secret = "x".repeat(43)
  const flow = {
    state: "s".repeat(43),
    nonce: "n".repeat(43),
    verifier: "v".repeat(64),
    locale: "uz",
    next: "/uz/home",
  }

  it("round-trips and cannot be read with another secret", async () => {
    const sealed = await sealFlow(flow, secret)
    expect(sealed).not.toContain(flow.verifier)
    expect(await openFlow(sealed, secret)).toEqual(flow)
    expect(await openFlow(sealed, "y".repeat(43))).toBeNull()
    expect(await openFlow("garbage", secret)).toBeNull()
  })
})

describe("safeNextPath", () => {
  it.each([
    ["/uz/home", "/uz/home"],
    ["/uz/add/AB3DEF9H?x=1", "/uz/add/AB3DEF9H?x=1"],
    ["https://evil.com", "/fallback"],
    ["//evil.com", "/fallback"],
    ["/\\evil.com", "/fallback"],
    [null, "/fallback"],
  ])("%s → %s", (input, expected) => {
    expect(safeNextPath(input, "/fallback")).toBe(expected)
  })
})

describe("CSP", () => {
  it("uses a nonce, strict-dynamic and no unsafe-eval in production", () => {
    const csp = buildCsp("abc", { dev: false, supabaseUrl: "https://ref.supabase.co" })
    expect(csp).toContain("'nonce-abc'")
    expect(csp).toContain("'strict-dynamic'")
    expect(csp).not.toContain("unsafe-eval")
    expect(csp).toContain("wss://ref.supabase.co")
    expect(csp).toContain("frame-ancestors 'self' https://web.telegram.org")
  })
})
