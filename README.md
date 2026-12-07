# Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos — Website & Telegram Bot

> **Public recognition. Private coordination. Secure management.**

An Ethiopian Orthodox Tewahedo organization platform serving deacons, featuring:

1. **Public Website** (`website/frontend`): Bilingual (Amharic & English) public presence, mission, approved deacon recognition, activities, news, and gallery.
2. **Private Deacon & Admin Dashboard** (`website/frontend` + `website/backend`): Role-based access (`PENDING_DEACON`, `DEACON`, `ATTENDANCE_OFFICER`, `ADMIN`), *Zikr Tera* Ethiopian calendar scheduling, 3-deacon assignments, attendance tracking, and audit logs.
3. **Telegram Bot** (`telegram-bot`): Standalone `grammY` service communicating exclusively in Amharic (`አማርኛ ብቻ`) via secured internal backend endpoints.

## Repository Structure

```text
saint-stephen-mahbere/
├── website/
│   ├── frontend/          # React + Vite + Tailwind public site & private dashboard
│   ├── backend/           # Express + Prisma REST API & internal bot API
│   └── shared/            # Shared TypeScript types, Zod schemas, Ethiopian calendar logic
├── telegram-bot/          # Standalone grammY Telegram bot service
├── documentation/         # API contracts, DB schema notes, deployment & backup runbooks
├── .gitignore
├── package.json
├── tsconfig.base.json
└── README.md
```

## Documentation

- [`documentation/api-contract.md`](./documentation/api-contract.md) — Public, private, admin, and HMAC-signed internal Telegram bot APIs
- [`documentation/database-schema.md`](./documentation/database-schema.md) — PostgreSQL & Prisma data model notes
- [`documentation/backup-and-restore.md`](./documentation/backup-and-restore.md) — `pg_dump` and `pg_restore` runbook
- [`documentation/deployment-runbook.md`](./documentation/deployment-runbook.md) — Local development & production deployment guide

## Quick Verification

```bash
npm run typecheck
npm run build
npm run test
```

## Security Notice

- Never commit `.env` files, database credentials, JWT secrets, internal API keys, or Telegram bot tokens.
- Keep *Zikr Tera* schedules, deacon assignments, private contact info, and attendance records strictly off public endpoints.
