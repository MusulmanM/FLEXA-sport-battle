/**
 * Friend codes power QR codes and share links. 8 chars from an alphabet without
 * look-alikes (0/O, 1/I/L), so people can also type them by hand.
 * Codes are generated in the database; this module only parses and formats them.
 */
export const FRIEND_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
export const FRIEND_CODE_LENGTH = 8

const FRIEND_CODE_RE = new RegExp(`^[${FRIEND_CODE_ALPHABET}]{${FRIEND_CODE_LENGTH}}$`)

export function normalizeFriendCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, "")
}

export function isFriendCode(raw: string): boolean {
  return FRIEND_CODE_RE.test(normalizeFriendCode(raw))
}

/** Friendships are stored once per pair with user_a < user_b. */
export function orderPair(a: string, b: string): [string, string] {
  if (a === b) throw new Error("A user cannot be paired with themselves")
  return a < b ? [a, b] : [b, a]
}

/**
 * Telegram `/start` payloads (max 64 chars, [A-Za-z0-9_-]).
 * - `f_<code>`   → add a friend by friend code
 * - `ref_<code>` → referral (rewarded with cosmetics only, phase 3+)
 */
export type StartPayload =
  { type: "friend"; code: string } | { type: "ref"; code: string } | { type: "none" }

export function parseStartPayload(payload: string | undefined | null): StartPayload {
  if (!payload || payload.length > 64 || !/^[A-Za-z0-9_-]+$/.test(payload)) return { type: "none" }
  if (payload.startsWith("f_")) {
    const code = normalizeFriendCode(payload.slice(2))
    return isFriendCode(code) ? { type: "friend", code } : { type: "none" }
  }
  if (payload.startsWith("ref_")) {
    const code = normalizeFriendCode(payload.slice(4))
    return isFriendCode(code) ? { type: "ref", code } : { type: "none" }
  }
  return { type: "none" }
}

export function buildFriendInviteLinks(input: {
  botUsername: string
  siteUrl: string
  locale: string
  code: string
}): { telegram: string; web: string } {
  const site = input.siteUrl.replace(/\/+$/, "")
  return {
    telegram: `https://t.me/${input.botUsername}?start=f_${input.code}`,
    web: `${site}/${input.locale}/add/${input.code}`,
  }
}

/** Online = seen within this window (heartbeat runs every 60 s while the app is visible). */
export const ONLINE_WINDOW_MS = 2 * 60 * 1000

export type PresenceActivity = "online" | "training" | "in_match"
export type PresenceStatus = PresenceActivity | "offline"

export function presenceStatus(
  lastSeenAt: string | Date | null | undefined,
  activity: PresenceActivity | null | undefined,
  now: Date = new Date(),
): PresenceStatus {
  if (!lastSeenAt) return "offline"
  const seen = typeof lastSeenAt === "string" ? new Date(lastSeenAt) : lastSeenAt
  if (now.getTime() - seen.getTime() > ONLINE_WINDOW_MS) return "offline"
  return activity ?? "online"
}
