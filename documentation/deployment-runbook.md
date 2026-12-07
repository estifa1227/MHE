# Deployment & Local Development Runbook — Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos (አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ)

## 1. Local Development Setup

### Prerequisites
- Node.js 20+ and npm 10+
- PostgreSQL 19 (`saint_stephen_mahbere` database owned by `mahbere_admin`; `ALTER USER mahbere_admin CREATEDB;` for local Prisma shadow database)
- Telegram Bot token from `@BotFather` (required to run `@mahbere/telegram-bot`)

### Step 1 — Install Dependencies & Build Shared Package
```powershell
npm install
npm run build -w @mahbere/shared
```

### Step 2 — Configure Environment Files (Never Commit `.env`)
1. Copy `website/backend/.env.example` to `website/backend/.env`:
   - Set `DATABASE_URL` with your `mahbere_admin` password.
   - Generate strong random 64-hex secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `BOT_INTERNAL_API_KEY`, and `BOT_HMAC_SECRET`.
   - Optionally set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` to seed the initial `ADMIN` account and bilingual Mission/About entries.
2. Copy `telegram-bot/.env.example` to `telegram-bot/.env`:
   - Set `TELEGRAM_BOT_TOKEN` from `@BotFather`.
   - Use the **exact same** `BOT_INTERNAL_API_KEY` and `BOT_HMAC_SECRET` as `website/backend/.env`.

### Step 3 — Run Prisma Migrations & Seed
```powershell
npm run prisma:migrate -w @mahbere/backend -- --name init
npm run prisma:seed -w @mahbere/backend
```

### Step 4 — Start All Services (3 Terminals)
```powershell
# Terminal 1: Backend REST & Internal Bot API (http://localhost:4000)
npm run dev -w @mahbere/backend

# Terminal 2: Frontend Website & Dashboard (http://localhost:5173)
npm run dev -w @mahbere/frontend

# Terminal 3: Standalone Amharic Telegram Bot
npm run dev -w @mahbere/telegram-bot
```

## 2. Production Deployment Checklist
- Set `NODE_ENV=production` in both backend and bot environments.
- Serve `website/frontend/dist` behind HTTPS (Nginx/Caddy/CDN) and reverse-proxy `/api` to `@mahbere/backend` (`PORT=4000`).
- Set `FRONTEND_ORIGIN` to the exact HTTPS public origin.
- Run `npm run prisma:deploy -w @mahbere/backend` after backing up PostgreSQL (see [`backup-and-restore.md`](./backup-and-restore.md)).
- Keep `BOT_INTERNAL_API_KEY`, `BOT_HMAC_SECRET`, `JWT_*`, and `TELEGRAM_BOT_TOKEN` strictly in your secret manager / server `.env` with `chmod 600` permissions.
- Verify `GET /api/health` returns `200 OK` and verify `git status` shows no `.env`, `.sql`, or `.dump` files tracked.
