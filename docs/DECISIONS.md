# Decisions

Choices that differ from, or fill gaps in, [SPEC.md](SPEC.md). Newest first.

## 2026-11-30 — Google sign-in added (spec §5.1 said Telegram only)

The product owner asked for Google sign-in next to Telegram. It uses Supabase Auth's built-in Google
provider (PKCE; `/api/auth/google/start` → Google → `/auth/oauth-callback`). Google players get a
profile without a Telegram id (`profile_private.telegram_id` is now nullable); a Telegram id that
arrives later is attached to the same profile. Bot features (reminders, invites) need a linked
Telegram account — a "link Telegram" setting comes with the bot phase. "One Telegram account = one
player" still holds; Google accounts are weaker against multi-accounting, which the anti-cheat phase
must account for.

## 2026-11-30 — Phase 1

### AI provider: Gemini behind an interface (spec §4 said Anthropic)

The product owner supplied a Google Gemini key. The AI coach (phase 6) will live in `packages/ai`
behind a provider interface with a Gemini adapter, so another provider can be added without touching
features. Exact model ids are taken from Google's docs when phase 6 starts. The key's `AQ.` prefix
differs from AI Studio keys (`AIza…`); it may be a Vertex AI express-mode key — confirm before phase 6.
Use a paid tier before launch: free-tier content may be used to improve Google's products.

### Telegram sign-in: our server verifies, Supabase issues the session

Telegram Login is OpenID Connect (code flow + PKCE, `oauth.telegram.org`). Supabase now supports
custom OIDC providers, but the Telegram **Mini App** signs users in with `initData` (an HMAC, not
OIDC), and the native app will use Telegram's mobile SDKs. To keep one code path:

1. The server verifies the identity: id_token (JWKS signature, `iss`, `aud` = bot id, `exp`, nonce)
   or `initData` (HMAC with the bot token, max age 24 h).
2. It finds or creates the Supabase auth user with the service role. `app_metadata.telegram_id`
   (not user-editable) drives a DB trigger that creates the profile rows. One Telegram account =
   one player (unique `telegram_id`).
3. It mints a normal Supabase session server-side (admin magic-link token → `verifyOtp`), which sets
   the usual httpOnly cookies. The internal email `tg<id>@users.flexa.invalid` is never emailed.

Scopes: `openid profile telegram:bot_access` — no phone number.

### Profiles split into public and private tables

`profiles` (nickname, name, avatar, country, city, presence) is readable by signed-in players;
`profile_private` (telegram id, birth year, goal, settings) only by its owner. Column-level grants
limit what clients may update; everything else goes through `SECURITY DEFINER` functions.

### Age: birth year only, youngest possible age assumed

We store the birth year, not the date. Rules use the youngest possible age
(`year_now − birth_year − 1`): minimum age 13 is enforced in the DB, and unknown age counts as a
minor (safer defaults).

### Presence by heartbeat, not Realtime presence

Phase 1 marks players online with a `touch_presence()` call every 60 s while the app is visible.
Friends see "online" for 2 minutes after the last beat. Realtime presence arrives with duels/lobbies,
where it is needed anyway.

### Cities from GeoNames, country names from the platform

Countries are ISO 3166-1 codes; names come from `Intl.DisplayNames` in the user's language.
Cities (population ≥ 15,000) are imported from GeoNames (CC BY 4.0) with
`pnpm --filter @flexa/db import:cities`. Region/district boundaries (needed for local leaderboards
and the map) come with phase 5.

### Design: palette "Volt", Oswald + Inter, logo direction "Volt X"

Dark near-black base, electric lime accent `#c6ff3d`, cyan secondary. Oswald (display, tabular
numbers) + Inter (text); both cover Uzbek Latin `oʻ gʻ` (U+02BB) and Cyrillic. Arabic font is added
with the first RTL locale. Living style page: `/<locale>/styleguide`.

### Offline shell without caching personal pages

The service worker caches hashed static assets and per-locale offline pages. Signed-in HTML is never
stored on the device (shared phones). Offline workout/run queues arrive with phases 2 and 5.

### Uzbek Cyrillic and Russian copy are drafts

All UI strings exist in uz, uz-Cyrl, ru, en. They were written by AI and need review by native
speakers before launch (spec §7).

### Local DB tests without Docker

`pnpm db:test` applies the migrations to a throwaway Postgres 17 with a small Supabase shim
(roles, `auth.uid()`, default privileges) and runs RLS/function tests. The real Supabase stack
(`supabase start`) needs Docker and is optional.
