# @flexa/db

Supabase schema as plain SQL migrations (`supabase/migrations`), with Row Level Security on every
table and deny-by-default grants.

- `pnpm db:test` (repo root) — applies the migrations to a throwaway Postgres with a minimal
  Supabase shim and runs `tests/*.test.sql` (RLS, constraints, functions). No Docker.
- `pnpm --filter @flexa/db import:cities` — imports GeoNames cities (population ≥ 15,000) into
  `geo_cities` using the service role key from `.env.local`.
- `pnpm --filter @flexa/db types` — regenerates `src/types.ts` from the live project
  (needs the Supabase CLI login and `SUPABASE_PROJECT_REF`).

Conventions: every table has `created_at`/`updated_at` (where rows change), RLS enabled, explicit
grants; client writes only via column grants checked by constraints, or via `SECURITY DEFINER`
functions with `search_path = ''` and `EXECUTE` revoked from `PUBLIC`.
