import "server-only"
import { presenceStatus, type PresenceStatus } from "@flexa/core"
import type { Database } from "@flexa/db"
import type { SupabaseClient } from "@supabase/supabase-js"

type Db = SupabaseClient<Database>

export interface PlayerCard {
  id: string
  username: string | null
  displayName: string
  avatarUrl: string | null
  countryCode: string | null
  status: PresenceStatus
}

const CARD_COLUMNS = "id, username, display_name, avatar_url, country_code, last_seen_at, activity"

type CardRow = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  "id" | "username" | "display_name" | "avatar_url" | "country_code" | "last_seen_at" | "activity"
>

export function toCard(row: CardRow, now = new Date()): PlayerCard {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name || row.username || "—",
    avatarUrl: row.avatar_url,
    countryCode: row.country_code,
    status: presenceStatus(row.last_seen_at, row.activity, now),
  }
}

export interface FriendEntry extends PlayerCard {
  level: number
  since: string
}

export async function getFriends(db: Db, me: string): Promise<FriendEntry[]> {
  const { data, error } = await db
    .from("friendships")
    .select(
      `level, created_at, user_a, user_b,
       a:profiles!friendships_user_a_fkey(${CARD_COLUMNS}),
       b:profiles!friendships_user_b_fkey(${CARD_COLUMNS})`,
    )
    .order("created_at", { ascending: false })
  if (error) throw error
  const now = new Date()
  const friends = data.map((row) => {
    const other = row.user_a === me ? row.b : row.a
    return { ...toCard(other, now), level: row.level, since: row.created_at }
  })
  // Online first, then by name.
  const rank = (status: PresenceStatus) => (status === "offline" ? 1 : 0)
  return friends.sort(
    (x, y) => rank(x.status) - rank(y.status) || x.displayName.localeCompare(y.displayName),
  )
}

export interface RequestEntry {
  id: string
  createdAt: string
  player: PlayerCard
}

export async function getFriendRequests(
  db: Db,
  me: string,
): Promise<{ incoming: RequestEntry[]; outgoing: RequestEntry[] }> {
  const { data, error } = await db
    .from("friend_requests")
    .select(
      `id, created_at, from_user, to_user,
       from:profiles!friend_requests_from_user_fkey(${CARD_COLUMNS}),
       to:profiles!friend_requests_to_user_fkey(${CARD_COLUMNS})`,
    )
    .eq("status", "pending")
    .order("created_at", { ascending: false })
  if (error) throw error
  const now = new Date()
  const incoming: RequestEntry[] = []
  const outgoing: RequestEntry[] = []
  for (const row of data) {
    if (row.to_user === me)
      incoming.push({ id: row.id, createdAt: row.created_at, player: toCard(row.from, now) })
    else outgoing.push({ id: row.id, createdAt: row.created_at, player: toCard(row.to, now) })
  }
  return { incoming, outgoing }
}

export async function countFriends(db: Db): Promise<number> {
  const { count, error } = await db.from("friendships").select("*", { count: "exact", head: true })
  if (error) throw error
  return count ?? 0
}

export async function countIncomingRequests(db: Db, me: string): Promise<number> {
  const { count, error } = await db
    .from("friend_requests")
    .select("*", { count: "exact", head: true })
    .eq("to_user", me)
    .eq("status", "pending")
  if (error) throw error
  return count ?? 0
}
