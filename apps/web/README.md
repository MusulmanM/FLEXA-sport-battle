# @flexa/web

Next.js 16 (App Router, Turbopack) PWA. Every page lives under `/<locale>` (`uz`, `uz-Cyrl`, `ru`, `en`).

## Structure

```
src/
  proxy.ts               CSP nonce + locale routing (next-intl) + Supabase session refresh
  app/[locale]/          Pages. (app)/ = signed-in area with the bottom bar
  app/api/               Auth (Telegram OIDC start, Mini App initData), account export/delete, bot webhook
  app/auth/callback/     Telegram OIDC redirect target (register it in @BotFather)
  features/              Feature folders: server actions, queries and components (profile, friends)
  components/            App-level components (bottom nav, language switcher, brand)
  lib/auth/              Telegram OIDC + initData verification, sign-in provisioning
  lib/supabase/          Server (RLS), admin (service role, server-only) and browser clients
  i18n/                  next-intl routing, request config, navigation helpers
e2e/                     Playwright smoke tests (mobile viewport)
public/sw.js             Service worker (offline shell)
```

## Rules of thumb

- Text: always through `next-intl` (`useTranslations` / `getTranslations`). Messages live in `@flexa/i18n`.
- Data: server components and server actions use the RLS-bound client. The admin client is only for
  sign-in provisioning and account deletion.
- Domain logic goes in `@flexa/core`, not in components.
- Colors, radius, motion: tokens from `@flexa/ui` only. See `/<locale>/styleguide`.

## Scripts

`pnpm dev` · `pnpm build` · `pnpm start` · `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm e2e`
