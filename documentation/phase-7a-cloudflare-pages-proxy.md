# Phase 7A — Cloudflare Pages Same-Origin API Proxy Preparation

**Saint Stephen Mahbere (`Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos`)**

> **Deployment Status:** Prepared and tested locally on branch `deployment/phase-7a-cloudflare-pages-proxy`. Nothing has been deployed to Cloudflare Pages or Render yet.

---

## 1. Architecture Overview

```text
Browser (https://<your-site>.pages.dev)
  ├─ Static SPA & PWA routes (`/`, `/deacons`, `/dashboard/*`, `/assets/*`)
  │    └─ Served directly from `website/frontend/dist` (excluded from Functions by `_routes.json`)
  └─ Same-origin `/api/*` requests (`fetch`, `FormData`, `Range`, cookies)
       └─ Cloudflare Pages Function (`website/frontend/functions/api/[[path]].ts`)
            ├─ Strips hop-by-hop headers, appends `x-forwarded-host`, `x-forwarded-proto`, `cf-connecting-ip`
            ├─ Streams request body verbatim (`duplex: 'half'`) and preserves query string & HTTP method
            ├─ Forwards `BACKEND_ORIGIN` over HTTPS with AbortController header timeout (`55s` default)
            ├─ Preserves status codes (including `206 Partial Content` & `4xx/5xx`) and streaming bodies
            └─ Preserves multiple `Set-Cookie` headers independently via `headers.getSetCookie()`
                 ▼
       Render Express Backend (`BACKEND_ORIGIN`)
```

### Monorepo Discovery Note (`Root directory: /`)
- The implementation lives at [`website/frontend/functions/api/[[path]].ts`](../website/frontend/functions/api/[[path]].ts) and is re-exported by [`functions/api/[[path]].ts`](../functions/api/[[path]].ts) so Cloudflare Pages discovers the `/api/*` Function automatically when **Root directory** is `/` (required for npm workspace resolution of `@mahbere/shared`).
- [`website/frontend/public/_routes.json`](../website/frontend/public/_routes.json) limits Function invocation strictly to `["/api/*"]` so static CDN assets and React SPA routes never consume Pages Function quota or get intercepted by `/api/*`.

---

## 2. Cloudflare Pages Build Settings

Configure the Cloudflare Pages project (**Pages**, not Workers Builds):

| Setting | Value |
| --- | --- |
| **Root directory** | `/` |
| **Build command** | `npm run build -w @mahbere/shared && npm run build -w @mahbere/frontend` |
| **Build output directory** | `website/frontend/dist` |
| **Deploy command** | *(None — remove `npx wrangler deploy`; Pages deploys `website/frontend/dist` automatically)* |

---

## 3. Environment Variables Configuration

### Cloudflare Pages Environment Variables (Dashboard -> Settings -> Environment variables)
| Variable | Required | Example Placeholder |
| --- | --- | --- |
| `BACKEND_ORIGIN` | **Yes** | `https://your-render-service.onrender.com` *(no trailing slash)* |
| `PROXY_TIMEOUT_MS` | No | `55000` *(upstream response header timeout in ms, max `120000`)* |

> See [`website/frontend/.dev.vars.example`](../website/frontend/.dev.vars.example) for local `wrangler pages dev` testing placeholders. Never hardcode production backend URLs or secrets in source files.

### Render Backend CORS Alignment
In Render Dashboard Environment Variables, set `FRONTEND_ORIGIN` to the exact Cloudflare Pages HTTPS origin (comma-separated if you also attach a custom domain):

```text
FRONTEND_ORIGIN=https://your-site.pages.dev
```

Do **not** use wildcard `*` origins when `credentials: true` is enabled.

---

## 4. Cookies, Auth, Media Streaming & PWA Compatibility

- **Refresh Cookies:** `website/backend/src/routes/auth.routes.ts` issues `mahbere_refresh_token` with `httpOnly: true`, `secure: true` (production), `sameSite: 'lax'`, `path: '/api/auth'`. Because browser calls go to the **same Pages origin** (`/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout`), `sameSite: 'lax'` works in all browsers without third-party cookie blocking.
- **Multiple `Set-Cookie` Headers:** Proxy reads `upstreamResponse.headers.getSetCookie()` (with `getAll` / single-header fallback) and calls `headers.append('Set-Cookie', ...)` so multiple cookies are never concatenated into one malformed header.
- **File Uploads & Range Streaming:** Streams multipart `FormData` uploads directly when local fallback is active, and streams `206 Partial Content`, `Accept-Ranges: bytes`, `Content-Range`, `Content-Length`, and `Content-Disposition` headers for audio/video/PDF/receipt responses without buffering.
- **PWA Compatibility:** `website/frontend/vite.config.ts` already configures Workbox `navigateFallbackDenylist: [/^\/api\//]` and `urlPattern: /^\/api\//, handler: 'NetworkOnly'`.

---

## 5. Verification Commands

```powershell
npm run build -w @mahbere/shared
npm run typecheck -w @mahbere/frontend
npm run test -w @mahbere/frontend
npm run build -w @mahbere/frontend
```
