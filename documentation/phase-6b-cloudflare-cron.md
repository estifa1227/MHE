# Phase 6B — Scheduled Jobs Migration to Cloudflare Worker Cron Triggers

**Saint Stephen Mahbere (`Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos`)**

> **Cutover Safety Notice:** Phase 6B deploys and tests the Cloudflare Cron architecture with `CRON_EXECUTION_ENABLED = "false"` by default. Existing backend `server.ts` in-process timers (`ENABLE_IN_PROCESS_SCHEDULER=true`) and `telegram-bot` dispatch polling remain active until explicit operator cutover approval.

---

## 1. Architecture & Cron Schedule Mapping

```text
Cloudflare Worker Cron Triggers (workers/cron-scheduler/src/index.ts)
  ├─ Cron "* * * * *" (every 60s, UTC)
  │    └─ POST /api/internal/cron/telegram-dispatch
  │         └─ Acquires `cron_lock:telegram-dispatch` (TTL 120s)
  │            └─ Runs `runDispatchCycle` from `@mahbere/telegram-bot`
  │               via in-process Prisma client & `TELEGRAM_BOT_TOKEN`
  └─ Cron "*/15 * * * *" (every 15m, UTC)
       ├─ POST /api/internal/cron/zikr-reminders
       │    └─ Acquires `cron_lock:zikr-reminders` (TTL 300s)
       │       └─ Runs `runScheduledZikrTeraReminderJob()`
       └─ POST /api/internal/cron/mewacho-overdue
            └─ Acquires `cron_lock:mewacho-overdue` (TTL 300s)
               └─ Runs `checkOverdueMewachoPayments()`
```

### Job Summary Table

| Job | Existing Origin | Cron Expression | Lock Key & TTL | Purpose |
| --- | --- | --- | --- | --- |
| `telegram-dispatch` | `telegram-bot/src/index.ts` (`60_000` ms) | `* * * * *` | `cron_lock:telegram-dispatch` (120s) | Sends queued Amharic Zikr Tera, reminder, manual/test, and Mewacho overdue Telegram messages and records `NotificationLog`. |
| `zikr-reminders` | `website/backend/src/server.ts` (`15 * 60_000` ms) | `*/15 * * * *` | `cron_lock:zikr-reminders` (300s) | Creates deduplicated in-app Zikr Tera coming-Sunday reminders for approved members (`D-3`, `D-1`, etc.). |
| `mewacho-overdue` | `website/backend/src/server.ts` (`15 * 60_000` ms) | `*/15 * * * *` | `cron_lock:mewacho-overdue` (300s) | Detects unpaid monthly Mewacho members after due Ethiopian day (`Africa/Addis_Ababa`), creates idempotent member/leader `Notification`s, and logs `SKIPPED_UNLINKED`. |

> **Why no business logic in Cloudflare Worker?** All Prisma queries, Ethiopian calendar computations (`kenat`), Mewacho rules, and Amharic dispatch formatting stay inside `@mahbere/backend` + `@mahbere/telegram-bot`.

---

## 2. Duplicate Execution Prevention & Distributed Locking

1. **PostgreSQL Compare-and-Swap Lock (`SystemSetting` table):**
   - Uses existing `SystemSetting` model (`cron_lock:telegram-dispatch`, `cron_lock:zikr-reminders`, `cron_lock:mewacho-overdue`) — **no database migration required**.
   - Lock payload stores `{ lockId, holder, acquiredAt, expiresAt, expiresAtMs }`.
   - New creation handles `P2002` unique races cleanly; existing row acquisition uses atomic `updateMany({ where: { key, updatedAt: existing.updatedAt } })` only when `expiresAtMs <= now` or `lockId === null`.
   - Lock release verifies `current.value.lockId === lockId` and `updatedAt` CAS so a slow or timed-out invocation can never release another worker's active lock.
   - If Render crashes mid-job, the lease expires automatically after `ttlMs` (`120s` / `300s`) and recovers on the next trigger.
2. **Database Deduplication Preserved:**
   - `runScheduledZikrTeraReminderJob`: unique `(userId, dedupeKey)` + `skipDuplicates: true`.
   - `checkOverdueMewachoPayments`: unique `(userId, dedupeKey)` for `MEWACHO_OVERDUE_*` & `MEWACHO_OVERDUE_SUMMARY_*`.
   - `runDispatchCycle`: `NotificationLog` checks (`sentLogs`, `existingSystemLogs`).
3. **In-Process Scheduler Protection:**
   - `website/backend/src/server.ts` now routes its 15-minute jobs through `executeZikrRemindersCronJob('in-process-scheduler')` and `executeMewachoOverdueCronJob('in-process-scheduler')`, preventing overlap even during transition.

---

## 3. Cloudflare Configuration & Secrets

Configuration: [`workers/cron-scheduler/wrangler.toml`](../workers/cron-scheduler/wrangler.toml)

- **Public `[vars]`:**
  - `BACKEND_URL` — Render backend HTTPS base URL
  - `BACKEND_TIMEOUT_MS` — `"45000"`
  - `CRON_EXECUTION_ENABLED` — `"false"` until cutover approval
- **Worker Secrets (`npx wrangler secret put`):**
  - `BOT_INTERNAL_API_KEY` — must match Render `BOT_INTERNAL_API_KEY`
  - `BOT_HMAC_SECRET` — must match Render `BOT_HMAC_SECRET`
- **Render Backend Environment Variables:**
  - Existing `BOT_INTERNAL_API_KEY`, `BOT_HMAC_SECRET`, `TELEGRAM_BOT_TOKEN` (needed by `telegram-dispatch` to send Telegram messages), and `ENABLE_IN_PROCESS_SCHEDULER` (`"true"` before cutover; `"false"` after cutover).

---

## 4. Local Testing Procedure

1. Run automated unit & integration tests across all packages:
   ```powershell
   npm run build -w @mahbere/shared
   npm run build -w @mahbere/telegram-bot
   npm run test -w @mahbere/shared
   npm run test -w @mahbere/telegram-bot
   npm run typecheck -w @mahbere/cron-scheduler-worker
   npm run test -w @mahbere/cron-scheduler-worker
   npm run typecheck -w @mahbere/backend
   npm run test -w @mahbere/backend
   ```
2. Local scheduled trigger dry-run via Wrangler (`workers/cron-scheduler/.dev.vars` copied from `.dev.vars.example`):
   ```powershell
   npx wrangler dev --config workers/cron-scheduler/wrangler.toml --test-scheduled
   # Trigger 1-minute dispatch test:
   Invoke-RestMethod -Uri "http://127.0.0.1:8787/__scheduled?cron=*+*+*+*+*"
   # Trigger 15-minute reminders & Mewacho test:
   Invoke-RestMethod -Uri "http://127.0.0.1:8787/__scheduled?cron=*/15+*+*+*+*"
   ```

---

## 5. Controlled Production Cutover Plan (Requires Explicit Approval)

1. **Deploy Worker in Paused Mode:** Keep `CRON_EXECUTION_ENABLED = "false"` in `wrangler.toml`, upload secrets (`BOT_INTERNAL_API_KEY`, `BOT_HMAC_SECRET`), and run `npx wrangler deploy --config workers/cron-scheduler/wrangler.toml`.
2. **Confirm Render Backend Readiness:** Redeploy Render from this branch with `TELEGRAM_BOT_TOKEN`, `BOT_INTERNAL_API_KEY`, `BOT_HMAC_SECRET`, and `ENABLE_IN_PROCESS_SCHEDULER=true`; verify `/health` returns `200`.
3. **Verify Internal Endpoint Auth:** Confirm unauthenticated `POST /api/internal/cron/telegram-dispatch` returns `401`.
4. **Verify Each Job Safely:** Verify Worker logs show paused skips (`CRON_EXECUTION_ENABLED != true`), or test `/__scheduled` against staging/local backend.
5. **Cut Over Schedulers (Single Active Scheduler Rule):**
   - Stop the standalone `telegram-bot` `runDispatchCycle` loop (if keeping only webhook + cron on Render + Cloudflare) or disable `DISPATCH` process.
   - Set `ENABLE_IN_PROCESS_SCHEDULER=false` on Render and redeploy.
   - Set `CRON_EXECUTION_ENABLED = "true"` in `workers/cron-scheduler/wrangler.toml` (or Cloudflare dashboard Vars) and run `npx wrangler deploy --config workers/cron-scheduler/wrangler.toml`.
6. **Confirm Live Execution:** Monitor `npx wrangler tail --config workers/cron-scheduler/wrangler.toml` and Render logs for `200 OK` responses on `* * * * *` and `*/15 * * * *` and verify `NotificationLog` / `SystemSetting` (`cron_lock:*`) updates.

---

## 6. Rollback Procedure

1. Immediately set `CRON_EXECUTION_ENABLED = "false"` in Cloudflare Worker variables (or `wrangler.toml` + `npx wrangler deploy`) — Cron execution pauses on the next tick.
2. Re-enable `ENABLE_IN_PROCESS_SCHEDULER=true` on Render and restart/redeploy the Render service.
3. Restart `telegram-bot` dispatch loop (`npm run start -w @mahbere/telegram-bot`) if stopped during cutover.
