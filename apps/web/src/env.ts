import "server-only"
import { z } from "zod"

/**
 * Server environment, validated on first use. Secrets never leave the server:
 * only NEXT_PUBLIC_* values are allowed in client code (see src/env.public.ts).
 *
 * Every variable is documented in /.env.example.
 */
/** `KEY=` (empty) in an .env file means "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional())

const schema = z.object({
  APP_URL: z.url(),
  TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[\w-]{30,}$/),
  TELEGRAM_BOT_USERNAME: z.string().regex(/^[A-Za-z0-9_]{5,32}$/),
  TELEGRAM_CLIENT_ID: z.string().regex(/^\d+$/),
  TELEGRAM_CLIENT_SECRET: optional(z.string().min(1)),
  AUTH_SECRET: z.string().min(32),
  AUTH_EMAIL_DOMAIN: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.string().default("users.flexa.invalid"),
  ),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  SUPABASE_SECRET_KEY: z.string().min(20),
})

export type ServerEnv = z.infer<typeof schema>

let cached: ServerEnv | undefined

export class MissingConfigError extends Error {
  constructor(public readonly fields: string[]) {
    super(`Server is not configured: ${fields.join(", ")}`)
  }
}

export function serverEnv(): ServerEnv {
  if (cached) return cached
  const parsed = schema.safeParse(process.env)
  if (!parsed.success) {
    throw new MissingConfigError([...new Set(parsed.error.issues.map((i) => i.path.join(".")))])
  }
  cached = parsed.data
  return cached
}

/** True when Supabase is configured (lets pages render a setup notice instead of crashing). */
export function hasSupabase(): boolean {
  return !!(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
}
