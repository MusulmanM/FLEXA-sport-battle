import { createWebhookHandler } from "@flexa/bot"

export const dynamic = "force-dynamic"

let handler: ((request: Request) => Promise<Response>) | undefined

/** Telegram bot webhook (set by `pnpm bot:setup`). The secret token header is verified by grammY. */
export async function POST(request: Request) {
  handler ??= createWebhookHandler()
  return handler(request)
}
