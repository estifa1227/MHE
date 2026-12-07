# Database Schema Overview — Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos (አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ)

## Core Models

- **`User`**: Central identity table holding authentication credentials, `Role` (`PUBLIC`, `PENDING_DEACON`, `DEACON`, `ATTENDANCE_OFFICER`, `ADMIN`), `AccountStatus` (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`), private contact fields (`phone`, `email`), and admin-curated public recognition fields (`isPublicProfileVisible`, `publicTitle*`, `publicBio*`, `publicAchievements*`).
- **`RefreshToken`**: Hashed JWT refresh tokens supporting rotation and revocation.
- **`TelegramLink`** & **`TelegramLinkCode`**: One-to-one mapping between a `User` and their `telegramUserId` / `chatId`, plus single-use hashed short-lived link verification codes.
- **`ZikrTeraEvent`** & **`ZikrTeraAssignment`**: Monthly *Zikr Tera* schedule (`@@unique([ethiopianYear, ethiopianMonth])`) storing both Ethiopian and Gregorian dates. Assignments use `slotNumber` (`1..3`) with `@@unique([zikrTeraId, slotNumber])` and `@@unique([zikrTeraId, deaconId])`, and the service layer enforces exactly 3 distinct approved deacons.
- **`AttendanceRecord`**: Role-scoped attendance per gathering and deacon (`PRESENT`, `ABSENT`, `EXCUSED`), recording `recordedById` and `updatedById`.
- **`MewachoContribution`**: Monthly financial contributions (`PAID`, `PENDING`, `EXEMPT`, `OVERDUE`) per deacon and Ethiopian year/month (`@@unique([deaconId, ethiopianYear, ethiopianMonth])`). Strictly private.
- **`NotificationLog`**: Delivery tracking (`SENT`, `FAILED`, `SKIPPED_UNLINKED`) for Telegram assignment alerts and reminders.
- **`PublicContent`** & **`PrivateAnnouncement`**: Bilingual (`En` / `Am`) public CMS entries and private deacon announcements.
- **`SystemSetting`**: Key-value JSON settings (e.g., `zikr_tera_reminder_days`, `site_identity`).
- **`AuditLog`**: Immutable administrative & attendance audit trail (`actorId`, `action`, `targetEntity`, `targetId`, `metadata`, `createdAt`).

## Security & Privacy Rules

- Public endpoints must query **only** `PublicContent` (`isPublished = true`) and `User` (`status = 'APPROVED' AND isPublicProfileVisible = true`), projecting **only** safe public profile fields.
- Never expose `email`, `phone`, `ZikrTeraEvent`, `ZikrTeraAssignment`, `AttendanceRecord`, or `AuditLog` on public routes.
