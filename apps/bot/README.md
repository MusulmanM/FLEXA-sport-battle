# @flexa/bot

Telegram bot built with [grammY](https://grammy.dev).

- **Production:** webhook. `apps/web` serves `POST /api/telegram/webhook` using `createWebhookHandler()`;
  requests without the `X-Telegram-Bot-Api-Secret-Token` header set by `setWebhook` are rejected.
- **Local:** `pnpm bot:dev` deletes the webhook and uses long polling.
- **Configuration:** `pnpm bot:setup` (needs an https `APP_URL`) sets the webhook, per-language
  commands and descriptions (uz, ru, default en) and the Mini App menu button.

Commands (phase 1): `/start` (with `f_<code>` friend deep links), `/lang`, `/stop`, `/help`.
Reminders, duel invites and clan news are added in later phases.

All texts come from `@flexa/i18n` (`bot.*`); the user's saved profile language wins over the
Telegram client language.
