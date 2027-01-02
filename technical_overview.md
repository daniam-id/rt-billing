# Technical Overview — RT-Billing Admin Dashboard

> Keputusan final dan batas remediasi: [docs/decisions/backend-remediation-final.md](docs/decisions/backend-remediation-final.md) (D-01..D-26 + T-01..T-06); status 62 temuan audit: [docs/decisions/backend-remediation-tracker.md](docs/decisions/backend-remediation-tracker.md); catatan integrasi R1.5: [docs/decisions/r1.5-integration-record.md](docs/decisions/r1.5-integration-record.md). R1 selesai dan terverifikasi pada `remediasi/r1` @ `1468caed`; R1.5 diintegrasikan pada `integration/r1.5-baseline` dan di-squash-merge ke `main` `60a29d64` melalui PR #30 (CI pasca-merge #73 lulus; PR sumber ditutup superseded; branch dipertahankan); verifikasi independen Wave C PASS (Reviewer RTBI-66, Verifier RTBI-67, Frontend & Visual Verifier RTBI-68); tanpa deploy; keputusan R2–R5 belum diimplementasikan; produksi tetap NO-GO.

## 1. Core Components

### 1.1 Frontend SPA (`apps/admin-web`)

| Module | Responsibility |
|--------|---------------|
| `src/app/` | Next.js App Router pages — route groups `(preview)` for landing/benchmark, `(auth)` for Login, Daftar, Lupa password, Buat password, and `(app)` for protected Dashboard, Households, Invoices & Rates, Ledger, Pengaturan RT |
| `src/components/` | Reusable UI atoms (Badge, Button, Modal) and domain components (KPIGrid, TransactionTable, MeterEditor, HouseholdTable, Sidebar, GettingStarted, PublicCard) |
| `src/context/useAuthStore.ts` | Zustand store — JWT token persistence, auth state, logout action |
| `src/lib/axios.ts` | Axios instance with request interceptor injecting `Authorization: Bearer <token>`; 401 clears the session and redirects to `/login` |
| `src/lib/queryClient.ts` | TanStack Query v5 client — stale time, retry config, global error handling |
| `src/hooks/` | Custom React Query hooks (`useDashboard`, `useBilling`, `useHouseholds`, `useBillTypes`, `useAccount`, `useRt`) encapsulating API calls + cache invalidation |
| `src/styles/globals.css` | Tailwind directives + Clean SaaS design tokens |

**Frontend preview handover:** `src/components/preview/PreviewEntry.tsx` loads the landing and demo dashboard from the typed React client module `src/lib/preview/PreviewRuntime.tsx` (`src/lib/preview/ledger.d.ts` declares `ledger.js`); Next.js pre-renders its markup into the static export and hydrates the interactions in the browser. Its visual rules stay scoped under `.rt-preview` in `src/styles/preview.css`. The landing and its noindex alias `/benchmark/` share `src/components/preview/Hero.tsx` with inline SVG illustrations. The demo embeds `/dashboard/` with shared demo storage. The actual build shows a local screenshot and login link. The exercises below the hero use a separate in-memory sample ledger. `src/lib/preview/ledger.js` is the single demo ledger used by both the preview and `src/lib/demoAdapter.ts`. Demo mutations persist only to browser `localStorage` under `rtb1:<mode>` keys; they never call the actual API or write to SQLite. `NEXT_PUBLIC_DEMO_MODE=true` exposes the preview dashboard at `/dashboard/` and routes demo CTAs there. With `false`, `/dashboard/` keeps the authenticated API-backed dashboard and public CTAs lead to `/login/`. The public landing's sample widgets remain browser-only demonstrations in either build. The app keeps `output: 'export'` and trailing-slash routes; local dashboard images and Geist font files are stored under `public/preview/` and `src/app/preview-fonts/`, with the font's SIL OFL 1.1 notice alongside it.

**Route-scoped assets and build aliases:** CSS and fonts load only for the routes that use them. `src/app/(preview)/layout.tsx` renders `PreviewShell` (`src/components/preview/PreviewShell.tsx`: `preview.css` + Geist/Geist Mono), which the demo app shell reuses so the preview CSS stays a single shared chunk; production preview pages also emit responsive preload links for `dashboard-desktop.webp`/`dashboard-mobile.webp`, and `Hero.tsx` renders a plain `<picture>`/`<img fetchPriority="high">` instead of `next/image`. `(auth)/layout.tsx` and `ProdAppShell` preload only Inter; the root layout keeps Inter with `preload: false` as the 404/body fallback. `next.config.js` aliases `rtb-preview-dashboard` (real `DashboardPreview` in demo, a null stub in production) and `rtb-app-shell` (`DemoAppShell` or `ProdAppShell`) at build time, and suffixes the webpack cache version with the build mode so sequential production and demo builds never reuse each other's chunks. The unused `htm` runtime was removed after `PreviewRuntime.tsx` replaced the `htm`-templated JSX.

**Frontend status & freeze:** The official frontend baseline is commit `f791fb0` on `feat/frontend-redesign` (PR #26 closed superseded by PR #30; base `main` `53a5528`). Do not redesign the frontend or change its visual identity; keep demo and actual mode separation (`NEXT_PUBLIC_DEMO_MODE`, demo never calls `/api/v1`); run the frontend regression suites after any API contract change; integrate demo-only features into the actual API only after the backend supports them safely; and do not sacrifice accessibility, performance, or interaction quality. Full handover, commands, limitations and provenance: [docs/serah-terima-frontend.md](docs/serah-terima-frontend.md). R1.5 mengintegrasikan frontend beku ini ke `main` melalui PR #30 (squash `60a29d64`) tanpa perubahan pada `apps/admin-web/**` (tree `917c21d7234e26c9fd8f016b7bbf1ec4e82fbd2b`; bukti di [docs/decisions/r1.5-integration-record.md](docs/decisions/r1.5-integration-record.md)).

**Design pattern:** Feature-based colocation. Each page imports domain-specific hooks and components. State split: Zustand (client auth) vs TanStack Query (server cache).

### 1.2 Backend REST API (`apps/api-server`)

| Module | Responsibility |
|--------|---------------|
| `src/index.ts` / `src/app.ts` | Listener entrypoint / reusable Express factory with middleware, routes and DB readiness |
| `src/config/env.ts` | Zod-validated environment variables (`DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`, `CORS_ORIGIN`, `REGISTRATION_OPEN`, `WEB_URL`, `SMTP_URL`, `MAIL_FROM`, `TRUST_PROXY`); production validation (D-26/T-02): `JWT_SECRET` ≥32 chars and not the placeholder, `JWT_EXPIRES_IN` ≥1s duration, `WEB_URL` explicit `https://` non-loopback, `CORS_ORIGIN` explicit list without wildcard, `TRUST_PROXY` 0..10, `REGISTRATION_OPEN=true` requires `SMTP_URL` + `MAIL_FROM` + `https://` `WEB_URL`; root `.env` discovery |
| `src/middleware/auth.ts` | JWT verification guard — verifies HS256 token, loads the user and `rtId` from the database, rejects mismatched `sessionVersion`, attaches `req.user` |
| `src/middleware/validate.ts` | Generic Zod schema validation middleware — validates `req.body`, `req.params`, `req.query` |
| `src/routes/` | Express Router definitions per domain (auth, account, rt, bill-types, billing, households, dashboard) |
| `src/services/` | Business logic layer — `rtId`-first functions consuming Prisma Client, returning typed results; account service handles registration, tokens, password and email change |
| `src/lib/` | `mailer.ts` (text mail via SMTP; explicit no-mail mode in production — one startup warning and 503 before token/mutation; console preview only outside production), `identity.ts` (email normalization), `rate-limits.ts` (login 10 failed/15m per IP + 20 failed/15m per account, mail 5/h per IP, password 20/15m per IP), `mail-throttle.ts` (per-recipient 3/h sliding window, in-memory single-process), `ledger-transaction.ts` (SQLite writer lock for billing mutations), `money.ts` (decimal money bounds), `prisma.ts` (SQLite URL `connection_limit=1` + startup WAL verification) |
| `src/types/index.ts` | Shared TypeScript interfaces for request/response payloads |
| `prisma/schema.prisma` | Declarative database schema — 6 models (Rt, User, PasswordToken, Household, BillType, BillRecord) |
| `prisma/seed.ts` | Explicit non-production synthetic demo seed; never overwrites existing records |

**Design pattern:** Service layer pattern. Routes handle HTTP concerns (parsing, status codes). Services handle domain logic (calculations, validations). Prisma Client is the sole data access mechanism.

### 1.3 Database Layer (SQLite)

Prisma 5.22.0 and all three tracked migrations (`20260614062328_init`, `20261211024000_ledger_tariff_snapshot`, `20261225120000_multi_rt`) target SQLite. PostgreSQL/Coolify remains a future direction requiring a separately authorized conversion and deployment. Run one API instance with a persistent local volume; SQLite serializes writers. Billing mutations obtain the writer lock before eligibility reads and commit atomically. At startup the API verifies `PRAGMA journal_mode=WAL` (fails fast without leaking paths/secrets) and appends `connection_limit=1` to the SQLite URL; backup must be WAL-compatible (`scripts/sqlite-backup.py`, online backup API + integrity check), see [OPERATIONS.md](OPERATIONS.md) and D-05/T-01. See [ARCHITECTURE.md](ARCHITECTURE.md) for the decision and trade-offs.

6 tables with relational integrity:

| Table | Key Constraints |
|-------|----------------|
| `Rt` | Owns all per-RT data; `name` and optional `whatsapp` |
| `User` | `username` unique across the system (email normalized to lowercase for new accounts), `rtId` required, `sessionVersion` default 0, nullable `passwordHash` for pending accounts |
| `PasswordToken` | `tokenHash` unique, one active token per `[userId, purpose]`, `purpose` string union (`password`/`email`), optional `newEmail`, `expiresAt` |
| `Household` | `[rtId, houseNumber]` unique, `status` string union (Active/Vacant), composite `[id, rtId]` unique |
| `BillType` | `[rtId, name]` unique, `chargeType` string union (Flat/Variable), composite `[id, rtId]` unique |
| `BillRecord` | Composite unique `[householdId, billTypeId, periodMonth]`, composite index `[householdId, periodMonth, paymentStat]`, composite FKs to `(id, rtId)` with `onDelete: Restrict`, frozen tariff/type snapshots |

Legacy rows from before `20261225120000_multi_rt` are assigned to one RT named "RT Pertama"; an empty database gets no RT. Every data service takes `rtId` as its first parameter, and IDs from another RT return 404.

---

## 2. Component Interactions

### 2.1 Data Flow

```
Browser (Next.js SPA)
  │
  ├─ Zustand: JWT session hydrated from localStorage
  ├─ Axios interceptor: attaches Bearer token to every request
  ├─ TanStack Query: manages server state cache
  │
  ▼ HTTPS / JSON
Express API (port 3001)
  │
  ├─ CORS middleware: allows admin-web origin
  ├─ Auth middleware: verifies JWT, loads user + rtId + sessionVersion from DB; public auth routes bypass it
  ├─ Zod middleware: validates request payloads
  ├─ Route → Service(rtId, ...) → Prisma Client
  │
  ▼ Prisma SQLite connector
SQLite (file:/data/rtbilling.db)
  │
  └─ Persistent local volume; single API instance, serialized writes
```

### 2.2 Key API Surface

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/health` | Database readiness |
| `POST` | `/api/v1/auth/login` | Authenticate with email or username → return JWT |
| `GET` | `/api/v1/auth/registration` | Registration open status |
| `POST` | `/api/v1/auth/register` | Self-register RT, user, starter bill types; send password link |
| `POST` | `/api/v1/auth/forgot-password` | Send password link if email exists (same response either way) |
| `POST` | `/api/v1/auth/password-link` | Inspect link without consuming it |
| `POST` | `/api/v1/auth/set-password` | Set password from link; consumes link and bumps `sessionVersion` |
| `GET` / `PUT` | `/api/v1/rt` | Read / rename own RT |
| `POST` | `/api/v1/account/email` | Request verified email change (current password required) |
| `GET/POST` | `/api/v1/households` | List / create households |
| `GET/PUT/DELETE` | `/api/v1/households/:id` | Read / update / delete household |
| `GET/POST` | `/api/v1/bill-types` | List / create bill types |
| `PUT` | `/api/v1/bill-types/:id` | Update tariff and activation for future initialization |
| `POST` | `/api/v1/billing/initialize` | Batch-create bills for a period |
| `DELETE` | `/api/v1/billing/reset/:period` | Bulk delete unpaid period records |
| `PUT` | `/api/v1/billing/meter/:id` | Update PDAM meter → auto-compute amount |
| `PUT` | `/api/v1/billing/pay/:id` | Mark Paid once; replay returns the original amount/timestamp |
| `GET` | `/api/v1/billing/records?period=YYYY-MM` | List period records |
| `GET` | `/api/v1/dashboard?period=YYYY-MM` | Aggregated KPI metrics |
| `GET` | `/api/v1/dashboard/periods` | List periods with records |

All write routes (POST/PUT/DELETE on households, bill-types, billing, and RT rename; 10 routes total) require an admin session (`requireAdmin`); non-admin accounts receive 403 and IDs belonging to another RT return 404. `POST /api/v1/account/email` is a self-service route for any authenticated user. In production without SMTP, `POST /api/v1/auth/forgot-password` and `POST /api/v1/account/email` return 503 before issuing tokens or mutating state.

### 2.3 Communication Pattern

- **Auth:** JWT with 24h default expiry (`JWT_EXPIRES_IN`), but no longer fully stateless: `requireAuth` verifies the token and then loads the user, `rtId`, and `sessionVersion` from the database on every request. A missing user or mismatched `sessionVersion` returns 401. Zustand persists the session in localStorage; reload hydrates it, logout/401 clears it. Password or email changes increment `sessionVersion`, ending older sessions; all users must log in once after the multi-RT upgrade. `rtId` is never accepted from URL, body, or query. All write routes require an admin role (403 otherwise); login, email, password and per-recipient email limits are in-memory single-process (T-03) and return 429 or uniform 202 with suppressed delivery; `X-Request-Id` is returned on every response.
- **Data fetching:** TanStack Query `useQuery` for reads, `useMutation` + `queryClient.invalidateQueries` for writes.
- **Validation:** Dual-layer — client-side form validation + server-side Zod schemas. Server is source of truth.

---

## 3. Deployment Architecture

### 3.1 Containerization

```yaml
# docker-compose.yml — 2 services; root Dockerfile targets
services:
  api-server:  # Node.js 20, port 3001, volume sqlite-data:/data
  admin-web:   # nginx static export, host 3000 -> container 80
```

### 3.2 Build Steps

| Service | Build | Command |
|---------|-------|---------|
| `api-server` | Root Dockerfile target `api` | `npm ci` → Prisma generate → TypeScript build; startup migrate deploy → `node dist/index.js`, never seed |
| `admin-web` | Root Dockerfile target `web` | `npm ci` → `next build` static export → nginx on port 80 |

### 3.3 Environment Variables

| Variable | Service | Purpose |
|----------|---------|---------|
| `DATABASE_URL` | api-server | SQLite file URL; Compose uses `file:/data/rtbilling.db`; API appends `connection_limit=1` and verifies WAL at startup |
| `JWT_SECRET` | api-server | JWT signing key; production requires ≥32 chars and rejects the `.env.example` placeholder (non-production ≥16) |
| `JWT_EXPIRES_IN` | api-server | JWT lifetime duration ≥1s; default `24h` |
| `PORT` | api-server | Server port (default 3001) |
| `CORS_ORIGIN` | api-server | Explicit comma-separated browser origin list; wildcard always rejected; production requires `https://` non-loopback origins |
| `REGISTRATION_OPEN` | api-server | Allow public self-registration; default `false`; in production `true` requires `SMTP_URL`, `MAIL_FROM`, and `https://` `WEB_URL` |
| `WEB_URL` | api-server | Public web origin used in email links; production requires explicit `https://` non-loopback origin |
| `SMTP_URL` / `MAIL_FROM` | api-server | SMTP delivery (`smtp(s)://` requires `MAIL_FROM`); when `SMTP_URL` is unset in production, explicit no-mail mode: one startup warning and 503 on email-dependent endpoints; outside production mail text is printed to the console |
| `TRUST_PROXY` | api-server | Express `trust proxy` hop count 0..10 for per-IP rate limits; explicit integer required in production; default `0` |
| `NEXT_PUBLIC_API_URL` | admin-web build | Browser-reachable API origin embedded in static JavaScript (HTTPS required in production builds; loopback http only with `ALLOW_LOCAL_API=true`) |

### 3.4 Target Platform

Docker Compose is the intended deployment unit; Coolify is a future target, not evidence of an active deployment. Podman artifact acceptance exercises the images directly and does not prove Docker Compose execution. Operational setup, backup and compatible artifact rollback are documented in [OPERATIONS.md](OPERATIONS.md).

---

## 4. Runtime Behavior

### 4.1 Application Initialization

**API Server startup sequence:**
1. Container startup applies the three tracked migrations without seeding, then loads and validates env vars via Zod (`config/env.ts`): production requires `JWT_SECRET` ≥32 non-placeholder chars, valid `JWT_EXPIRES_IN` ≥1s, explicit `https://` non-loopback `WEB_URL`, explicit `CORS_ORIGIN` without wildcard, explicit `TRUST_PROXY` 0..10; `REGISTRATION_OPEN=true` additionally requires `SMTP_URL`, `MAIL_FROM`, and an `https://` `WEB_URL`; invalid config exits 1 with field names/messages only
2. Initialize Prisma Client with `connection_limit=1` and verify `PRAGMA journal_mode=WAL` before listening (fail fast with sanitized error); in production without `SMTP_URL`, log one `[mail] disabled: SMTP_URL not set; email-dependent features are disabled` warning
3. Mount middleware stack (order in `apps/api-server/src/app.ts`): request ID (`X-Request-Id`) → `helmet` → CORS → JSON parser (`limit: '1mb'`) → morgan access log (non-test, with requestId, sanitized) → `/health` → public auth routes (`/api/v1/auth`) → Auth guard (DB-backed, `requireAuth`) → Routes (admin-only writes) → 404 handler → error handler
4. Bind to `PORT` (3001)
5. `/health` queries the database and returns 503 when the schema is unavailable

**Frontend startup sequence:**
1. Next.js hydrates root layout (QueryClientProvider, auth check); route-scoped shells apply Inter (app/auth) or Geist (preview/demo) fonts and CSS
2. Zustand store initializes (checks for existing JWT)
3. If no valid JWT → redirect to `/login`
4. If valid JWT → render Dashboard, fire TanStack Query fetches

### 4.2 Request Lifecycle (Example: Mark Payment)

1. User clicks "Mark Paid" button on TransactionTable row
2. `useBilling` hook fires `mutation.mutate(billId)`
3. Axios sends `PUT /api/v1/billing/pay/:id` with Bearer token
4. Express auth middleware validates JWT
5. Billing service validates meter/snapshot eligibility and atomically marks Paid with a server timestamp; replay preserves the original values
6. Response 200 returns updated record
7. TanStack Query invalidates `["dashboard"]` and `["billing"]` query keys
8. KPI grid and table re-render with fresh data

### 4.3 Business Workflow: Billing Cycle

1. **Initialize period:** Admin selects strict YYYY-MM → `POST /billing/initialize` → records for Active households × active BillTypes, with tariff/type snapshots. Flat types get immediate totals; PDAM awaits meter entry.
2. **Enter meters:** Admin inputs bounded integral readings → `PUT /billing/meter/:id` → validates `final >= initial`, computes `totalAmount = delta * ratePerUnitSnapshot` with Decimal. Paid records cannot be edited.
3. **Collect payments:** As residents pay, admin clicks "Mark Paid" → `PUT /billing/pay/:id`.
4. **Monitor:** Dashboard refreshes on mutation, showing collection rate, revenue and arrears from Overdue only, with separate Paid/Pending/Overdue counts. Bills for period YYYY-MM are due through 23:59:59 WIB on the 10th of the next month; from 00:00 WIB on the 11th (UTC+7) unpaid Pending bills are reported as Overdue. Paid bills stay Paid, and the derived status does not rewrite stored amounts, tariff snapshots or payment history.
5. **Reset (if needed):** Admin can delete a period's records ONLY if none are marked "Paid" → `DELETE /billing/reset/:period`.

### 4.4 Error Handling

- **API errors:** Express global error handler returns `{ ok: false, error: string, details?: ... }` with an appropriate status, `X-Request-Id`, and sanitized internal logs: malformed JSON → 400, body >1 MB → 413, unsupported encoding → 415, DB contention/unavailable or missing schema → 503, unexpected failures → 500 without stack/paths/secrets.
- **Validation errors:** Zod parse failures return 400 with field-level error messages; periods are bounded to years 2000–2100 (D-25).
- **Auth errors:** Invalid/expired JWT, missing token, missing user, or mismatched `sessionVersion` returns 401. Non-admin on write routes returns 403. IDs belonging to another RT return 404, identical to a missing ID.
- **Business rule violations:** Duplicate period or duplicate bill type → 409. Paid records exist on reset → 400. Meter update on a Paid bill → 409. Invalid meter delta → 400. Registration closed → 403. Rate limit exceeded → 429. Email-dependent routes in explicit no-mail mode → 503. Invalid/expired/used password or email-change link → 400.
- **Frontend errors:** QueryStatus distinguishes loading, request failure, empty source and filter-empty states. Mutation errors retain inputs and provide retry/recovery without resubmitting uncertain payments. React Error Boundary wraps page-level crashes.
