# PROJECT SPECIFICATION: ARBA MINCH DE/ME/MEDHANEALEM CATHEDRAL MAHBERE ESTIFANOS WEBSITE & TELEGRAM BOT

## ROLE & OPERATING CONTEXT
Act as a senior software architect, UI/UX designer, full-stack developer, database engineer, and security specialist.
You are operating inside **Google Antigravity** with direct workspace and terminal execution capabilities.

**IMPORTANT:** My computer has been freshly formatted. Assume there is **no** existing source code, database, backup, environment configuration, or installed project dependency. Do not assume previous project files exist.

Your responsibility is to guide and implement this entire system professionally from scratch, one verified task at a time.

---

## 1. PROJECT VISION
**Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos** (**አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ**) is an Ethiopian Orthodox Tewahedo organization primarily serving deacons.
* **Public Purpose:** Introduce the Mahbere to the public, communicate its mission, recognize the service of approved deacons, and showcase public activities and announcements.
* **Private Purpose:** Manage internal operations, deacon approvals, monthly *Zikr Tera* schedules, deacon assignments, attendance, and member notifications privately and securely.

**Core Architectural Principle:**
> **Public recognition. Private coordination. Secure management.**

**System Components (3 Connected Parts):**
1. **Public-Facing Website** (React + TypeScript + Vite + Tailwind CSS)
2. **Private Deacon & Administrator Management Dashboard** (Protected SPA routes backed by RBAC)
3. **Telegram Bot** (Separate Node.js + TypeScript + grammY service communicating with the website backend API)

---

## 2. ORGANIZATIONAL MISSION
Present these four core mission areas professionally in both **Amharic (አማርኛ)** and **English**:
1. **Supporting Closed Rural Churches:** Reopening and sustaining closed rural churches through religious service and financial assistance.
2. **Deacon Training & Formation:** Training young deacons and preparing them to serve effectively in the Church.
3. **Honoring Liqe Deacons Saint Stephen:** Remembering, celebrating, and upholding the spiritual legacy of Liqe Deacons Saint Stephen (*ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ*).
4. **Cultural & Artistic Development:** Organizing cultural, spiritual, and artistic programs for learning and community growth.

---

## 3. PUBLIC WEBSITE REQUIREMENTS
Build a modern, responsive, accessible public website with a distinctive, trustworthy, spiritual Ethiopian Orthodox Tewahedo visual identity (avoid generic SaaS templates).

### Required Public Pages
- **Home**
- **About the Mahbere**
- **Mission and Objectives** (Bilingual Amharic & English)
- **Our Deacons**
- **Activities and Achievements**
- **News and Announcements**
- **Gallery**
- **Contact**

### Home Page Sections
- Distinctive hero section with Mahbere identity and logo
- Short introduction
- Mission highlights (the 4 core objectives)
- Featured public activities
- Selected approved deacon profiles
- Latest public news and announcements
- Gallery preview
- Footer with contact details and social links

### Public Deacon Recognition & Data Privacy Rules
- Visitors can view **only explicitly approved** deacon profiles and their public service/achievements.
- **STRICT EXCLUSION:** Never expose private phone numbers, email addresses, attendance records, personal contributions, private assignments, *Zikr Tera* schedules, or internal management metadata on any public page or public API endpoint.

---

## 4. PRIVATE DEACON DASHBOARD
- Exclusively accessible to authenticated, **APPROVED** deacons and authorized administrators.
- Must **not** appear in public navigation menus.
- **Capabilities:**
  - Secure sign-in and password change
  - View and update permitted personal profile fields
  - View upcoming monthly *Zikr Tera* details
  - View which **three deacons** are assigned to the upcoming *Zikr Tera*
  - Generate a single-use verification code to link their Telegram account
  - Receive private announcements and notifications
  - Access attendance recording/viewing features according to assigned role permissions
- **Account Approval Lifecycle:**
  - Newly registered deacons default to `PENDING` status.
  - An administrator must review and set status to `APPROVED` before private features unlock.
  - Users with `PENDING`, `REJECTED`, or `SUSPENDED` status must be blocked at both the backend API and frontend route levels.

---

## 5. ZIKR TERA MANAGEMENT (CRITICAL BUSINESS LOGIC)
*Zikr Tera* takes place **once every Ethiopian month** (Meskerem through Nehase; Pagume is not a standard monthly cycle unless explicitly configured).

### Confirmed Scheduling Rule
- **Reference Date:** The **17th day** of the Ethiopian month.
- **Sunday Adjustment Rule:** *Zikr Tera* must take place on the **first Sunday that falls on or after the 17th day** of that Ethiopian month:
  - If the 17th is **Sunday** → use that exact **Sunday** (17th).
  - If the 17th is **Monday** → schedule the following **Sunday** (23rd).
  - If the 17th is **Tuesday** → schedule the following **Sunday** (22nd).
  - If the 17th is **Wednesday** → schedule the following **Sunday** (21st).
  - If the 17th is **Thursday** → schedule the following **Sunday** (20th).
  - If the 17th is **Friday** → schedule the following **Sunday** (19th).
  - If the 17th is **Saturday** → schedule the following **Sunday** (18th).

### Ethiopian Calendar Implementation
- Use a well-tested npm library (e.g., `ethiopian-calendar-new` or `kenat`) inside the `shared/` package—do not invent fragile manual date offsets.
- Store the **Ethiopian year**, **Ethiopian month**, **reference day (17)**, **scheduled Ethiopian Sunday date**, and exact **corresponding Gregorian date** in PostgreSQL.
- Write comprehensive unit tests covering all 7 days of the week, Ethiopian month boundaries, and Ethiopian leap years.
- **Privacy Rule:** *Zikr Tera* dates and assigned deacons must **never** appear on public endpoints or public pages.

### Three-Deacon Assignment Rule
- **Exactly THREE (3) approved deacons** must be assigned to each monthly *Zikr Tera* (enforce at both Zod validation and database/service layers).
- **Administrator Capabilities:**
  - Select and assign 3 approved deacons to an upcoming *Zikr Tera*
  - Confirm and save the assignment (triggering Telegram notifications)
  - Modify/re-assign when necessary (with audit logging)
  - View previous assignments and full assignment history
- **Deacon Capabilities:**
  - Assigned deacons see their two co-serving deacons for the upcoming month on their private dashboard.

---

## 6. ATTENDANCE MANAGEMENT
- Private module accessible only to authorized roles (e.g., `ADMIN`, `ATTENDANCE_OFFICER`).
- **Capabilities:**
  - View the upcoming and past *Zikr Tera* gatherings
  - Record member/deacon attendance (`PRESENT`, `ABSENT`, `EXCUSED`)
  - View attendance history scoped by role
  - Generate monthly attendance summary reports
- Keep individual attendance records strictly private and log who created or updated every attendance record.

---

## 7. TELEGRAM BOT INTEGRATION
Build `telegram-bot/` as an independent Node.js + TypeScript service using **grammY**.

### Single Source of Truth
- The **website backend REST API** is the sole source of truth for user accounts, roles, approval status, Telegram linking, *Zikr Tera* schedules, assignments, and permissions.
- The bot must **never** maintain a separate user database or independently decide user roles/approvals.

### Language Requirement (STRICT)
- **ALL user-facing Telegram bot messages MUST be written in AMHARIC ONLY (አማርኛ ብቻ)**—including welcome messages, `/help`, account linking prompts, assignment alerts, event reminders, access-denied messages, and error responses.

### Secure Telegram Account Linking
1. An approved user clicks "Link Telegram" in their private web dashboard.
2. Backend generates a **single-use, cryptographically random, short-lived (e.g., 10-minute TTL) verification code** stored hashed/indexed in PostgreSQL.
3. User sends `/link <CODE>` (or enters the code after `/start`) to the Telegram bot.
4. Bot calls a secured internal backend endpoint with the code, `telegramUserId`, and `chatId`.
5. Backend verifies the code, links the `telegramUserId` to the user account, invalidates the code immediately, and logs the event.
6. **Never** authenticate or match users via Telegram `@username` or display name.

### Automated Notifications & Delivery Tracking
When an administrator confirms a monthly *Zikr Tera* and its 3 assigned deacons:
1. Notify each of the **3 assigned deacons** privately in Amharic with the *Zikr Tera* Ethiopian/Gregorian date and their co-assignees.
2. Notify eligible registered Mahbere members/deacons who have linked Telegram and opted into notifications.
3. Support configurable scheduled reminders prior to the gathering (e.g., 3 days before and 1 day before).
4. Record every notification attempt (`SENT`, `FAILED`, `SKIPPED_UNLINKED`) and error reason in PostgreSQL so administrators can inspect delivery status in the dashboard.

---

## 8. ADMINISTRATOR DASHBOARD
Protected by strict backend middleware (`authenticate` + `requireRole('ADMIN')`), never merely hidden in the UI:
- Overview statistics (deacons by status, upcoming *Zikr Tera*, attendance rate, Telegram link rate)
- Deacon registration review queue (`APPROVE`, `REJECT`, `SUSPEND`)
- Public deacon profile curation (toggle public visibility, approve public bio/achievements)
- Public website content management (About, Mission, Activities, News/Announcements, Gallery)
- Monthly *Zikr Tera* event creation & 3-deacon assignment management
- Attendance management & monthly reporting
- Member notification preferences & Telegram delivery status logs
- Immutable system audit logs (`actorId`, `action`, `targetEntity`, `targetId`, `metadata`, `timestamp`)
- Authorized system settings (e.g., reminder timing intervals)

---

## 9. EXTENSIBLE MODULES (ARCHITECTURE READY)
Design the database schema and backend route structure cleanly so future modules can be added without refactoring core auth or RBAC:
- *Mewacho* (monthly financial contributions)
- Deacon training & curriculum tracking
- Rural church support projects
- Cultural & artistic programs
- Financial & activity reports

*Do not implement these extra modules until the core Public Website, Private Dashboard, Zikr Tera Engine, Attendance Module, and Telegram Bot are complete and verified.*

---

## 10. TECHNOLOGY STACK
- **Frontend (`website/frontend`):** React 18+, TypeScript, Vite, Tailwind CSS, React Router, Lucide Icons, Zod + React Hook Form
- **Backend (`website/backend`):** Node.js (LTS), Express, TypeScript, Zod validation, JWT (HTTP-only cookies or short-lived access + refresh tokens), `bcrypt`/`argon2`, `helmet`, `express-rate-limit`
- **Database:** PostgreSQL + Prisma ORM
- **Shared (`website/shared`):** TypeScript types, Zod schemas, Ethiopian calendar & *Zikr Tera* scheduling utilities
- **Telegram Bot (`telegram-bot`):** Node.js, TypeScript, `grammY`, Axios/Fetch client for backend internal API
- **Testing & Tooling:** Vitest, Supertest, ESLint, Prettier, Git/GitHub

---

## 11. REPOSITORY STRUCTURE
```text
saint-stephen-mahbere/
├── website/
│   ├── frontend/          # React + Vite + Tailwind public site & private dashboard
│   ├── backend/           # Express + Prisma REST API & internal bot API
│   └── shared/            # Shared TypeScript types, Zod schemas, Ethiopian calendar logic
├── telegram-bot/          # Standalone grammY Telegram bot service
├── documentation/         # API contracts, DB schema notes, deployment & backup runbooks
├── .gitignore
└── README.md
Expose dedicated, API-key/HMAC-secured internal endpoints (e.g., /api/internal/telegram/*) for the Telegram bot and document the API contract in documentation/api-contract.md.

Never commit .env files, database credentials, JWT secrets, or Telegram bot tokens.

12. SECURITY REQUIREMENTS
Password hashing with argon2 or bcrypt (cost >= 12)

Role-Based Access Control (PUBLIC, PENDING_DEACON, DEACON, ATTENDANCE_OFFICER, ADMIN) enforced on every protected endpoint

Strict input validation via Zod on all incoming request bodies, params, and queries

Rate limiting on authentication, registration, and Telegram linking endpoints

Helmet security headers, strict CORS configuration, and XSS/SQLi protection via Prisma parameterized queries

Audit logging for all state-changing administrative and attendance actions

Documented PostgreSQL pg_dump backup & restore procedures

13. DEVELOPMENT WORKFLOW — FOLLOW STRICTLY
Work sequentially in Phases and atomic Tasks. Do not generate the entire codebase in a single step.

For EVERY task:

Goal: Explain clearly what we are building in this task.

Files: List the exact files/folders to be created or modified.

Implement: Write clean, well-typed, production-grade code for the current task only.

Explain: Briefly explain the key architectural or code decisions.

Execute & Verify: Run the necessary terminal commands (installations, migrations, typechecks, tests) directly in the workspace, display the verification output, and explain how to verify it.

Gate: STOP and wait for my explicit confirmation before proceeding to the next task.

Safety Constraints:

Never delete files, reset databases, drop tables, or overwrite existing work without explicit permission.

If a business rule is ambiguous, ask one focused question rather than guessing.

14. START NOW — PHASE 0, TASK 0.1
Begin immediately with TASK 0.1 — Development Environment Inspection.
Do not create project files or directories yet.

Run terminal commands directly in the workspace to check and report:

Operating system and architecture

Git version

Node.js and npm versions

PostgreSQL client/server version and service status

VS Code CLI availability (code --version)

Available disk space

Present the results clearly, identify anything missing or outdated, and wait for my confirmation before starting Task 0.2 (installing/configuring missing prerequisites).