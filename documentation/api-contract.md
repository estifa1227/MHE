# API Contract — Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos (አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ)

Base URL (local dev): `http://localhost:4000/api`

## 1. Public Routes (`/api/public/*` — No Auth Required)

Strictly excludes private phone numbers, email addresses, *Zikr Tera* schedules, deacon assignments, attendance records, and internal metadata.

- `GET /api/health` — Service health check.
- `GET /api/public/site-config` — Live Admin-configured website branding, home hero copy, and public contact details.
- `GET /api/public/overview` — Published `ABOUT`, `MISSION`, featured `ACTIVITY`, latest `NEWS`, `GALLERY`, publicly visible `APPROVED` deacons, and `siteIdentity`.
- `GET /api/public/content?category=ABOUT|MISSION|ACTIVITY|NEWS|GALLERY&limit=N` — Published bilingual CMS items.
- `GET /api/public/content/:slug` — Single published CMS item by slug.
- `GET /api/public/deacons` — Publicly curated `APPROVED` deacon profiles (`id`, `fullName*`, `publicTitle*`, `publicBio*`, `publicAchievements*`, `avatarUrl`, `serviceStartYear`).
- `GET /api/public/daily-liturgical?month=&day=&year=` — Today's (`Africa/Addis_Ababa`) or requested Ethiopian liturgical reading (*የቀኑ መታሰቢያ*, *ምስባክ*, *ስንክሳር*) with zero private Zikr Tera data.

## 2. Authentication Routes (`/api/auth/*`)

- `POST /api/auth/register` — Registers a new deacon (`role = PENDING_DEACON`, `status = PENDING`). Rate-limited.
- `POST /api/auth/login` — Verifies credentials, returns short-lived JWT `accessToken` + sets `httpOnly` `mahbere_refresh_token` cookie. Blocks `REJECTED` and `SUSPENDED` accounts.
- `POST /api/auth/refresh` — Rotates `mahbere_refresh_token` cookie and returns fresh `accessToken`.
- `POST /api/auth/logout` — Revokes refresh token and clears cookie.
- `GET /api/auth/me` (`Bearer`) — Returns current authenticated user profile and status.
- `POST /api/auth/change-password` (`Bearer` + `APPROVED`) — Updates password (`bcryptjs` cost `12`) and revokes existing refresh tokens.

## 3. Private Deacon, Notification & Announcement Routes (`Bearer` + `APPROVED`)

- `GET /api/deacon/zikr-tera` — Monthly *Zikr Tera* schedule with the 3 assigned deacons (`fullName*`, `publicTitle*`, `avatarUrl`), `isCurrentUserAssigned`, and `coServants`.
- `GET /api/deacon/library?category=METSAHFT|ZEMA|ZIK|MEZMUR|OTHER&q=...` — Published liturgical library resources for approved deacons.
- `GET /api/deacon/library/:id/file` — Authenticated file stream supporting HTTP `Range` (`206 Partial Content`) and `?download=1`.
- `PATCH /api/deacon/profile` — Update permitted personal profile fields (`fullName`, `fullNameAm`, `phone`, `telegramNotificationsEnabled`, `publicBio`, `publicBioAm`).
- `GET /api/notifications` — User's in-app notifications (`HIGH` / `NORMAL`) and `unreadCount`.
- `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` — Mark notifications read.
- `GET /api/announcements` — Active private announcements (`ADMIN` sees inactive too).
- `POST /api/announcements`, `PATCH /api/announcements/:id`, `DELETE /api/announcements/:id` (`ADMIN`) — Manage private announcements.
- `POST /api/telegram/link-code` — Generates single-use 10-minute verification code (`XXXX-XXXX`).
- `DELETE /api/telegram/link` — Unlinks Telegram account.
- `GET /api/telegram/notifications` (`ADMIN`) — Delivery logs (`SENT`, `FAILED`, `SKIPPED_UNLINKED`).

## 4. Private Zikr Tera & Attendance Routes (`Bearer` + `APPROVED`)

- `GET /api/zikr-tera/upcoming` — Next upcoming *Zikr Tera* gathering, 3 assigned deacons, and `coServants` if current deacon is assigned.
- `GET /api/zikr-tera` — List *Zikr Tera* gatherings.
- `POST /api/zikr-tera` (`ADMIN`) — Create gathering for `(ethiopianYear, ethiopianMonth)` using Ethiopian calendar Sunday-on-or-after-17th engine.
- `PUT /api/zikr-tera/:id/assignments` (`ADMIN`) — Assign **exactly 3 distinct approved deacons** (`{ deaconIds: [uuid, uuid, uuid], confirm: boolean }`). Logs `SKIPPED_UNLINKED` for unlinked opted-in members on confirm.
- `PATCH /api/zikr-tera/:id/status` (`ADMIN`) — Transition status (`DRAFT`, `CONFIRMED`, `COMPLETED`, `CANCELLED`).
- `DELETE /api/zikr-tera/:id` (`ADMIN`) — Delete a *Zikr Tera* gathering and cascade assignments/attendance.
- `GET /api/zikr-tera/:id/history` (`ADMIN`) — Assignment audit history.
- `GET /api/mewacho/my` — Current deacon's own *Mewacho* monthly contribution history and summary totals.
- `GET /api/mewacho`, `POST /api/mewacho`, `PATCH /api/mewacho/:id`, `DELETE /api/mewacho/:id` (`ADMIN`) — Manage monthly *Mewacho* contributions.
- `GET /api/attendance/my` — Current deacon's own attendance history.
- `GET /api/attendance/zikr-tera/:id` (`ADMIN` | `ATTENDANCE_OFFICER`) — Gathering attendance roster.
- `PUT /api/attendance/zikr-tera/:id` (`ADMIN` | `ATTENDANCE_OFFICER`) — Batch upsert (`PRESENT`, `ABSENT`, `EXCUSED`).
- `GET /api/attendance/reports/monthly` (`ADMIN` | `ATTENDANCE_OFFICER`) — Monthly attendance summary report.

## 5. Admin Management Routes (`Bearer` + `ADMIN`)

- `GET /api/admin/overview` — Dashboard stats (deacons by status, Telegram link rate, attendance rate, upcoming gathering).
- `GET /api/admin/deacons?status=...` — Review queue and member management list.
- `PATCH /api/admin/deacons/:id/review` — `APPROVE`, `REJECT`, or `SUSPEND` (optionally assign `role`).
- `PATCH /api/admin/deacons/:id/curation` — Curate public recognition visibility & bilingual bio/achievements.
- `DELETE /api/admin/deacons/:id` — Delete a deacon account (cannot delete self).
- `GET/POST/PATCH/DELETE /api/admin/content` — Bilingual public CMS CRUD.
- `GET /api/admin/audit-logs` — Immutable audit log feed.
- `GET/PUT/DELETE /api/admin/settings/:key` — System settings (e.g., `zikr_tera_reminder_days`).
- `PUT/DELETE /api/admin/site-identity` — Edit or clear website name, home hero copy, and public branding.
- `GET/POST/PATCH/DELETE /api/admin/library` — Upload (PDF ≤ 50 MB; MP3/M4A/WAV/MP4 ≤ 150 MB), link, update, publish/unpublish, and delete liturgical library resources.
- `GET/PUT/POST/DELETE /api/admin/daily-liturgical` — Manage public daily Ethiopian Orthodox *Metasebiya*, *Misbak*, and *Synaxarium* readings.

## 6. Secured Internal Telegram Bot API (`/api/internal/telegram/*`)

Every request MUST include:
- `x-internal-api-key`: Must match `BOT_INTERNAL_API_KEY`.
- `x-timestamp`: Unix epoch milliseconds (within ±5 minutes).
- `x-signature`: Hex `HMAC-SHA256(BOT_HMAC_SECRET, "${timestamp}.${METHOD}.${originalUrl}.${rawBody}")`.

Endpoints:
- `POST /api/internal/telegram/link` — Verify single-use code (`{ code, telegramUserId, chatId }`), bind Telegram user ID, invalidate code immediately.
- `GET /api/internal/telegram/me/:telegramUserId` — Check link & `APPROVED` authorization status.
- `GET /api/internal/telegram/zikr-tera/upcoming/:telegramUserId` — Fetch upcoming confirmed *Zikr Tera* & co-servants for linked approved user.
- `GET /api/internal/telegram/dispatches` — Fetch pending Telegram assignment notifications, member announcements, and scheduled reminders (`D-3`, `D-1`, etc.).
- `POST /api/internal/telegram/dispatches/report` — Record `SENT` / `FAILED` delivery outcomes into `NotificationLog`.
