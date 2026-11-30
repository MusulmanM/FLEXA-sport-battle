# FLEXA

**Flex your strength.** A free, mobile-first web platform where people compete in real sports:
the phone camera counts reps on the device, GPS tracks runs, and every verified rep moves the
player, their city, their clan and their country up the rankings.

- Product and engineering spec: [docs/SPEC.md](docs/SPEC.md)
- Decisions and deviations: [docs/DECISIONS.md](docs/DECISIONS.md)

## Status

| Phase | Scope                                                                                                                                      | State                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| 1     | Monorepo, design system, i18n (uz, uz-Cyrl, ru, en), Telegram login + bot, profiles, friends, onboarding, PWA shell, bottom navigation, CI | **Built** — deploy needs Supabase + Vercel + Telegram Login secret |
| 2     | Camera workouts (pose engine, 4 exercises, Pose Lab)                                                                                       | Next                                                               |
| 3–9   | Competition, teams & clans, running & territory, AI coach, live ops, bot & Mini App, hardening                                             | Planned                                                            |

## Repository

```
apps/
  web/        Next.js 16 (App Router) PWA + API routes + Telegram webhook
  bot/        Telegram bot (grammY): webhook handler for web, long polling locally
packages/
  core/       Pure TypeScript domain logic (no browser/Node APIs) — reused by the future native app
  i18n/       Locales and ICU messages for web, bot and notifications
  ui/         Design tokens (Tailwind v4 theme) and components
  db/         Supabase migrations (RLS everywhere), SQL tests, generated types, data imports
docs/         Spec and decisions
```

## Requirements

- Node.js ≥ 24, pnpm 12 (`corepack enable` or `npm i -g pnpm@12`)
- For `pnpm db:test`: PostgreSQL server binaries (17 preferred) — no Docker needed

## Getting started

```bash
pnpm install
cp .env.example .env.local      # fill in the values; every variable is documented
pnpm dev                        # web on http://localhost:3000
pnpm bot:dev                    # Telegram bot with long polling (separate terminal)
```

Without Supabase variables the public pages work and signed-in pages redirect to the login page.

## Quality gates

```bash
pnpm lint          # ESLint (Next.js + typescript-eslint)
pnpm typecheck     # strict TypeScript in every package
pnpm test          # Vitest (core, i18n, bot, web auth) + database migration/RLS tests
pnpm --filter @flexa/web build
pnpm e2e           # Playwright smoke tests against the production build (mobile viewport)
```

Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium` to use a system Chromium.

## Deploying (Supabase + Vercel + Telegram)

1. **Supabase** — create a project (region: Frankfurt `eu-central-1` to start; keep it configurable).
   Apply `packages/db/supabase/migrations/*.sql` (SQL editor or `supabase db push --workdir packages/db`),
   then import cities: `pnpm --filter @flexa/db import:cities`.
2. **Vercel** — import the GitHub repo, set **Root Directory** to `apps/web` (framework: Next.js),
   add every variable from `.env.example`. Use the production domain as `APP_URL`.
3. **Telegram** — in @BotFather's mini app → your bot → **Login Widget**: copy the Client Secret into
   `TELEGRAM_CLIENT_SECRET` and add Allowed URLs `<APP_URL>` and `<APP_URL>/auth/callback`.
   Then run `pnpm bot:setup` (sets the webhook, commands in uz/ru/en, descriptions and the Mini App menu button).

## Data attribution

City data © [GeoNames](https://www.geonames.org/), CC BY 4.0.
