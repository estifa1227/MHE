# Phase 6A — Telegram Bot Webhook Migration (Cloudflare Worker)

**Saint Stephen Mahbere (`Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos`)**

> **Scope Note (Phase 6A Only):** This document covers migrating incoming Telegram update reception from local long polling (`bot.start()`) to a Cloudflare Worker webhook. Scheduled jobs and notification cron triggers remain unchanged and are deferred to **Phase 6B**. Do **not** activate the production webhook or stop the existing polling bot until Phase 6A is reviewed and ready for cutover.

---

## 1. New Worker Architecture

```text
Telegram Bot API (HTTPS POST Update)
  │  Header: X-Telegram-Bot-Api-Secret-Token: <TELEGRAM_WEBHOOK_SECRET>
  ▼
Cloudflare Worker (workers/telegram-webhook/src/index.ts)
  ├─ 1. Enforces POST method (405 otherwise) and / or /webhook path (404 otherwise)
  ├─ 2. Verifies X-Telegram-Bot-Api-Secret-Token with constant-time SHA-256 comparison (401 on mismatch)
  ├─ 3. Enforces payload size limit (MAX_BODY_BYTES, default 262144 bytes -> 413)
  ├─ 4. Parses & validates Telegram Update JSON (positive safe integer update_id -> 400)
  ├─ 5. Signs forwarded payload with HMAC-SHA256 (Web Crypto API):
  │     - x-internal-api-key: <BOT_INTERNAL_API_KEY>
  │     - x-timestamp: <epoch_ms>
  │     - x-signature: HMAC-SHA256("${timestamp}.POST.${originalUrl}.${rawBody}", BOT_HMAC_SECRET)
  └─ 6. POSTs raw JSON body to BACKEND_URL/api/internal/telegram/webhook with AbortController timeout (504 on timeout, 502 on upstream failure)
  ▼
Render Express Backend (website/backend/src/routes/internalTelegram.routes.ts)
  ├─ 1. Express JSON middleware preserves exact UTF-8 `rawBody`
  ├─ 2. verifyInternalBotAuth enforces API key, <= 5-minute timestamp window, and HMAC signature
  ├─ 3. TelegramWebhookUpdateSchema validates payload
  ├─ 4. telegramWebhook.service.ts deduplicates repeat `update_id` values in bounded in-memory TTL cache
  └─ 5. Runs existing `createMahbereBot` grammY command handlers (`/start`, `/help`, `/link`, `/status`, `/zikr`, text link codes)
        against existing PostgreSQL/Prisma services (`telegram.service.ts`) and sends Amharic replies via `TELEGRAM_BOT_TOKEN`
```

### Why This Design?
- The Cloudflare Worker remains tiny (~230 lines, zero runtime npm dependencies, sub-millisecond crypto) with no Prisma, Express, bcrypt, or database logic.
- All existing Amharic formatting, clerical title normalization, Zikr Tera lookups, single-use link code verification, and audit logging remain intact inside Express + `@mahbere/telegram-bot`.
- No database schema changes or migrations were required.

---

## 2. Required Cloudflare Configuration

Worker configuration lives in [`workers/telegram-webhook/wrangler.toml`](../workers/telegram-webhook/wrangler.toml):

- **Worker name:** `mahbere-telegram-webhook`
- **Entry point:** `src/index.ts`
- **Non-secret `[vars]`:**
  - `BACKEND_URL`: Render backend public URL (for example `https://mahbere-estifanos-api.onrender.com`; do **not** include credentials in this URL)
  - `BACKEND_TIMEOUT_MS`: `"45000"` (allows Render Free cold starts up to 45s while timing out safely before Telegram's ~60s retry window)
  - `MAX_BODY_BYTES`: `"262144"` (256 KB body cap)

Render backend configuration ([`render.yaml`](../render.yaml)):
- `buildCommand` builds `@mahbere/shared`, `@mahbere/telegram-bot`, Prisma Client, and `@mahbere/backend`.
- Environment variables already required: `BOT_INTERNAL_API_KEY`, `BOT_HMAC_SECRET`, plus new `TELEGRAM_BOT_TOKEN` (`sync: false` in Render Dashboard).

---

## 3. Required Secrets

Never commit secrets to Git, print them in terminal logs, or expose them in `website/frontend`.

### Cloudflare Worker Secrets (set via `wrangler secret put`)
| Name | Purpose |
| --- | --- |
| `TELEGRAM_WEBHOOK_SECRET` | Random 32+ character string registered with Telegram `setWebhook`; verified via `X-Telegram-Bot-Api-Secret-Token`. |
| `BOT_INTERNAL_API_KEY` | Must match `BOT_INTERNAL_API_KEY` on Render backend (`x-internal-api-key`). |
| `BOT_HMAC_SECRET` | Must match `BOT_HMAC_SECRET` on Render backend (signs forwarded requests). |

### Render Backend Secret (set in Render Dashboard -> Environment)
| Name | Purpose |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token from `@BotFather`, used by backend grammY instance to send Amharic replies when processing webhook updates. |

> **Local placeholder template:** Copy `workers/telegram-webhook/.dev.vars.example` to `workers/telegram-webhook/.dev.vars` (gitignored) for local `wrangler dev` testing.

---

## 4. Local Testing Procedure

### Run Automated Unit & Integration Tests
```powershell
npm run build -w @mahbere/shared
npm run build -w @mahbere/telegram-bot
npm run typecheck -w @mahbere/telegram-webhook-worker
npm run test -w @mahbere/telegram-webhook-worker
npm run typecheck -w @mahbere/backend
npm run test -w @mahbere/backend
```

### Local End-to-End Dry Run (`wrangler dev` + Local Express)
1. Ensure local backend `.env` has `BOT_INTERNAL_API_KEY`, `BOT_HMAC_SECRET`, and `TELEGRAM_BOT_TOKEN` configured, and start backend:
   ```powershell
   npm run dev -w @mahbere/backend
   ```
2. Copy `workers/telegram-webhook/.dev.vars.example` to `workers/telegram-webhook/.dev.vars` and fill local test secrets matching backend `.env` with `BACKEND_URL=http://localhost:4000`.
3. Start the Worker locally:
   ```powershell
   npx wrangler dev --config workers/telegram-webhook/wrangler.toml
   ```
4. Send a signed local test POST request (do **not** use a real production bot token unless testing deliberately without polling running):
   ```powershell
   Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8787/webhook" `
     -Headers @{ "X-Telegram-Bot-Api-Secret-Token" = "<local-dev-secret>" } `
     -ContentType "application/json" `
     -Body '{"update_id":123456,"message":{"message_id":1,"date":1700000000,"chat":{"id":12345,"type":"private"},"from":{"id":12345,"is_bot":false,"first_name":"Test"},"text":"/help"}}'
   ```

---

## 5. Cloudflare Deployment Procedure (Before Cutover)

1. Authenticate Wrangler locally (one time):
   ```powershell
   npx wrangler login
   ```
2. Update `BACKEND_URL` in `workers/telegram-webhook/wrangler.toml` (or Cloudflare dashboard Vars) to your live Render HTTPS backend URL.
3. Ensure `TELEGRAM_BOT_TOKEN`, `BOT_INTERNAL_API_KEY`, and `BOT_HMAC_SECRET` are set in **Render** Environment Variables and redeploy the Render backend so `POST /api/internal/telegram/webhook` is live.
4. Configure Cloudflare Worker secrets (entered interactively so secrets stay out of command history):
   ```powershell
   npx wrangler secret put TELEGRAM_WEBHOOK_SECRET --config workers/telegram-webhook/wrangler.toml
   npx wrangler secret put BOT_INTERNAL_API_KEY --config workers/telegram-webhook/wrangler.toml
   npx wrangler secret put BOT_HMAC_SECRET --config workers/telegram-webhook/wrangler.toml
   ```
5. Deploy the Worker:
   ```powershell
   npx wrangler deploy --config workers/telegram-webhook/wrangler.toml
   ```
   Record the resulting `https://mahbere-telegram-webhook.<subdomain>.workers.dev/webhook` URL.
6. Confirm unauthenticated rejection before registering with Telegram: a `POST` without `X-Telegram-Bot-Api-Secret-Token` must return `401` (`{"ok":false,"error":"UNAUTHORIZED"}`).

---

## 6. Telegram Webhook Activation Procedure (Cutover — Requires Explicit Approval)

> **CRITICAL:** Telegram **cannot** run `getUpdates` long polling and webhook delivery simultaneously. Only execute this cutover once ready to stop long polling.

1. **Stop the existing long-polling bot receiver first** (and set `TELEGRAM_POLLING_ENABLED=false` in `telegram-bot/.env` if keeping the standalone dispatcher temporarily until Phase 6B).
2. **Verify no polling process is running** locally or on another host.
3. **Register the webhook with Telegram** (set `$env:BOT_TOKEN` and `$env:WEBHOOK_SECRET` interactively in your local PowerShell session — never paste secrets into chat or commit them):
   ```powershell
   $body = @{
     url = "https://mahbere-telegram-webhook.<subdomain>.workers.dev/webhook"
     secret_token = $env:WEBHOOK_SECRET
     allowed_updates = @("message")
   } | ConvertTo-Json

   Invoke-RestMethod -Method Post `
     -Uri "https://api.telegram.org/bot$($env:BOT_TOKEN)/setWebhook" `
     -ContentType "application/json" `
     -Body $body
   ```
   Expect `ok: true` and `result: true`.

---

## 7. Verifying Webhook Status

1. Check Telegram's webhook registration metadata (never print the token or `secret_token`):
   ```powershell
   Invoke-RestMethod -Method Get `
     -Uri "https://api.telegram.org/bot$($env:BOT_TOKEN)/getWebhookInfo" |
     Select-Object -ExpandProperty result |
     Select-Object url, has_custom_certificate, pending_update_count, last_error_date, last_error_message
   ```
   Confirm:
   - `url` matches your Worker `/webhook` URL.
   - `last_error_message` is empty/null.
   - `pending_update_count` returns to `0`.
2. Send `/start`, `/help`, `/status`, and `/zikr` to the bot in Telegram and inspect:
   - Cloudflare Worker Logs (`npx wrangler tail --config workers/telegram-webhook/wrangler.toml`).
   - Render service logs for `POST /api/internal/telegram/webhook` returning `200 OK`.

---

## 8. Rollback Procedure (Revert to Long Polling)

If anything behaves unexpectedly after cutover:

1. **Delete the Telegram webhook** (keeps pending queue intact or drops stale updates as desired):
   ```powershell
   Invoke-RestMethod -Method Post `
     -Uri "https://api.telegram.org/bot$($env:BOT_TOKEN)/deleteWebhook"
   ```
2. Verify `getWebhookInfo` returns an empty `url` (`""`).
3. Ensure `TELEGRAM_POLLING_ENABLED=true` (the default) in `telegram-bot/.env`.
4. Restart the existing polling bot (`npm run dev -w @mahbere/telegram-bot` or `npm run start -w @mahbere/telegram-bot`).
