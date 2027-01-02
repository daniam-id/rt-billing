# AGENTS.md — RT-Billing Admin Dashboard

> Context and instructions for AI coding agents working on this project.

## Project Overview

Monorepo neighborhood billing admin dashboard (npm workspaces). Express REST API + Next.js SPA + SQLite. PostgreSQL/Coolify is a future deployment direction, not the active provider.

## Architecture

- **Monorepo:** `apps/api-server` (Express + Prisma) and `apps/admin-web` (Next.js + Tailwind) — npm workspaces
- **Docs:** [PRD](prd.md) | [Architecture](ARCHITECTURE.md) | [Technical Overview](technical_overview.md) | [Plan](rt-billing-mvp.md) | [Final Decisions](docs/decisions/backend-remediation-final.md) | [Remediation Tracker](docs/decisions/backend-remediation-tracker.md) | [R1.5 Integration Record](docs/decisions/r1.5-integration-record.md)

## Frontend baseline & freeze (f791fb0)

- **Official baseline:** commit `f791fb0` on `feat/frontend-redesign` (PR #26 closed superseded by PR #30; base `main` `53a5528`). Frontend development is frozen for the current scope; full handover in [docs/serah-terima-frontend.md](docs/serah-terima-frontend.md).
- **Do not redesign the frontend** or change its visual identity without the owner's approval.
- **Keep demo/actual mode separation:** `NEXT_PUBLIC_DEMO_MODE` selects the build; demo mode never calls `/api/v1` and stores data only in browser `localStorage`.
- **Run the frontend regression suites after any API contract change** (`npm test`, preview Playwright, typecheck, lint, both builds).
- **Integrate demo-only features into the actual API only after the backend supports them safely.**
- **Do not sacrifice accessibility, performance, or interaction quality.**

## Remediation status (R0–R5)

- Keputusan final D-01..D-26 + T-01..T-06 dan tracker 62 temuan adalah sumber kanonik; produksi tetap NO-GO dan F0 (P0) tetap OPEN untuk R2.
- R1 selesai dan terverifikasi independen pada `remediasi/r1` @ `1468caed` (PR #29 ditutup superseded oleh PR #30).
- R1.5 diintegrasikan pada `integration/r1.5-baseline` (lima PR sumber: #29, #26, #25, #27, #28) dan di-squash-merge ke `main` `60a29d64` melalui PR #30 (2027-01-02T15:43:06Z; alasan: ruleset `required_linear_history`); verifikasi independen Wave C PASS (Reviewer RTBI-66, Verifier RTBI-67, Frontend & Visual Verifier RTBI-68); CI pasca-merge #73 lulus; PR sumber ditutup superseded (branch dipertahankan); tanpa deploy; bukti di [docs/decisions/r1.5-integration-record.md](docs/decisions/r1.5-integration-record.md).
- R2–R5 belum diimplementasikan; tes kontrak API permanen wajib menyertai perubahan kontrak R2 (T-06).

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 14, TypeScript, Tailwind CSS 3.4, Zustand, TanStack Query v5, Axios |
| Backend | Express.js, TypeScript, Prisma 5, Zod, jsonwebtoken, bcrypt, nodemailer, express-rate-limit |
| Database | SQLite (Prisma 5); single persistent API volume |
| Deploy | Docker Compose → Coolify |

## Quick Commands

```bash
# Install all
npm ci

# Dev servers
npm -w @rt-billing/api-server run dev   # API on :3001
npm -w @rt-billing/admin-web run dev    # Web on :3000

# Database
cd apps/api-server
npx prisma migrate dev --name <name>  # Run migrations
DEMO_SEED=true DEMO_SEED_PASSWORD='<synthetic-password-min-12-chars>' npx prisma db seed  # Explicit non-production demo only
npx prisma studio                     # DB browser
npx prisma generate                   # Regenerate client

# Build
npm -w @rt-billing/api-server run build
npm -w @rt-billing/admin-web run build

# Docker
docker compose up --build             # API + static web; SQLite volume
docker compose down                   # Keep ledger volume

# Type check
npm -w @rt-billing/api-server exec tsc --noEmit
npm -w @rt-billing/admin-web exec tsc --noEmit

# End-to-end onboarding (real API + temp SQLite + console mail)
npm -w @rt-billing/admin-web run test:e2e
```

## Project Structure

```
apps/
├── api-server/
│   ├── prisma/          # schema.prisma, seed.ts, migrations/
│   └── src/
│       ├── config/      # Zod-validated env
│       ├── lib/         # mailer.ts, identity.ts, rate-limits.ts, prisma.ts
│       ├── middleware/   # auth.ts (JWT + DB sessionVersion), validate.ts (Zod)
│       ├── routes/      # auth, account, rt, bill-types, billing, households, dashboard
│       ├── services/    # Business logic (rtId-first functions)
│       └── types/       # Shared TS interfaces
└── admin-web/
    ├── e2e/             # Real API + temp SQLite onboarding proof
    └── src/
        ├── app/         # Next.js App Router pages (public + protected)
        ├── components/  # UI atoms + domain components
        ├── context/     # Zustand stores
        ├── hooks/       # TanStack Query hooks
        └── lib/         # Axios instance, QueryClient
```

## Code Patterns

- **Backend:** Route → Service → Prisma. Routes handle HTTP, services handle logic.
- **Frontend:** Page → Hook → Axios → API. Hooks encapsulate queries/mutations.
- **Validation:** Zod on both server (middleware) and client (form validation).
- **Auth:** JWT membawa `userId`, `username`, `role`, dan `sessionVersion`. `requireAuth` memuat user dan `rtId` dari database pada setiap request, menolak `sessionVersion` yang tidak cocok, dan menjaga semua route kecuali route publik auth (`GET /auth/registration`, `POST /auth/login`, `POST /auth/register`, `POST /auth/forgot-password`, `POST /auth/password-link`, `POST /auth/set-password`). JWT tidak lagi sepenuhnya stateless: perubahan password atau email menaikkan `sessionVersion` dan mengakhiri sesi lama.
- **Multi-RT isolation:** Setiap service data (warga, jenis iuran, tagihan, dashboard, RT) menerima `rtId` sebagai parameter pertama dan punya tes isolasi. `rtId` hanya berasal dari `requireAuth` (database), tidak pernah dari URL, body, atau query. ID milik RT lain dijawab 404.
- **Styling:** Tailwind utility classes only. Clean SaaS tokens: `#FFFFFF`/`#F8FAFC` bg, `#E2E8F0` borders, no shadows, Inter font.

## Conventions

- TypeScript strict mode in both apps
- camelCase for variables/functions, PascalCase for components/types
- API routes prefixed `/api/v1/`
- Period format: `YYYY-MM` (Zod regex validated)
- All DB enums as string unions, not Prisma enums
- Prisma `onDelete: Restrict` on BillRecord FKs
- Passwords hashed with bcrypt (12 rounds)

## Environment Variables

Copy `.env.example` to `.env` in project root. Core variables:

```
DATABASE_URL=file:./dev.db
JWT_SECRET=<random secret; >=32 chars in production, >=16 non-production>
PORT=3001
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Production configuration (validated at startup per `OPERATIONS.md`; D-26/T-02):

- `JWT_SECRET` must be at least 32 characters and must not be the `.env.example` placeholder; `JWT_EXPIRES_IN` must be a valid duration of at least 1 second (default `24h`).
- `WEB_URL` must be an explicit `https://` origin that is not loopback/unspecified (used in email links).
- `CORS_ORIGIN` must be an explicit comma-separated list of origins (wildcard is always rejected; loopback http only outside production).
- `TRUST_PROXY` must be an explicit integer 0..10 in production (default `0`).
- `REGISTRATION_OPEN=true` in production refuses to start unless `SMTP_URL`, `MAIL_FROM`, and an `https://` `WEB_URL` are set.
- **Explicit no-mail mode:** in production without `SMTP_URL`, the API logs one startup warning (`[mail] disabled: SMTP_URL not set; email-dependent features are disabled`) and email-dependent endpoints (`POST /api/v1/auth/forgot-password`, `POST /api/v1/account/email`) return 503 `Layanan email belum dikonfigurasi. Hubungi pengurus RT.` before issuing tokens or mutating state; it never claims email was sent. Outside production without SMTP, mail text (including password links) is printed to the API console for development/test only.
- **SQLite:** the API verifies `PRAGMA journal_mode=WAL` at startup and appends `connection_limit=1` to the SQLite URL; run a single API instance on a persistent local volume and use the WAL-compatible backup (`scripts/sqlite-backup.py`). See `OPERATIONS.md`.

## Critical Rules

- ✅ **ALWAYS consult all 3 files before work:** `AGENTS.md`, `rt-billing-mvp.md`, `technical_overview.md`
- ✅ **MUST update PROGRESS.md before commits**
- ✅ **Maintain consistency with patterns** described above
- ✅ **Document significant changes** in PROGRESS.md
- ✅ **No purple/violet colors** in the UI
- ✅ **No drop shadows** — Clean SaaS spec uses borders only
- ✅ **Create a dedicated branch** for major code changes
- ✅ **Setiap service data menerima `rtId` pertama dan punya tes isolasi**
- ✅ **Jangan menjalankan `npm install`, `npm update`, atau `npm audit fix` untuk remediasi R1.5; gunakan `npm ci` dan PR terpisah (T-04)**
- ✅ **Pertahankan validasi konfigurasi produksi dan mode tanpa-email eksplisit (D-26/T-02); jangan menambah fallback email diam-diam**

## Testing

```bash
npm test                 # Backend + frontend unit + e2e onboarding + consistent-backup tests
npm run typecheck
npm run lint
npm run build
npm -w @rt-billing/admin-web run test:e2e  # Real API + temp SQLite + console mail on :3412/:3413
npm -w @rt-billing/admin-web run test:unit  # Frozen frontend unit tests (3)
npm -w @rt-billing/admin-web exec -- playwright test --config playwright.preview.config.ts  # Frozen preview Playwright (31)
npm run test:acceptance  # Disposable Podman artifacts + real API/browser/SQLite recovery
```

Frozen frontend suites: unit 3, main Playwright 109 (port 3411), preview Playwright 31 (port 3412), e2e onboarding 2 (real API on 3413 + static export on 3412, temp SQLite, `REGISTRATION_OPEN=true`, no SMTP, password links read from API stdout). PR #29 CI's "101 frontend unit" figure was the old main-tree Playwright suite (101 tests), not the frozen frontend; always run the frozen suites after integration. `npm run test:acceptance` requires Podman (BLOCKED on devices without Podman; do not claim pass). Do not run frontend tests and `next build` concurrently; both write `apps/admin-web/.next`.

## API Reference

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| GET | `/health` | ❌ | Database readiness |
| POST | `/api/v1/auth/login` | ❌ | Login with email or username → JWT |
| GET | `/api/v1/auth/registration` | ❌ | Registration open status |
| POST | `/api/v1/auth/register` | ❌ | Self-register RT, user, starter bill types; send password link |
| POST | `/api/v1/auth/forgot-password` | ❌ | Send password link if email exists |
| POST | `/api/v1/auth/password-link` | ❌ | Inspect link without consuming it |
| POST | `/api/v1/auth/set-password` | ❌ | Set password from link; consumes link and bumps `sessionVersion` |
| GET/PUT | `/api/v1/rt` | ✅ | Read/rename own RT |
| POST | `/api/v1/account/email` | ✅ | Request verified email change |
| GET/POST | `/api/v1/households` | ✅ | List/create households |
| GET/PUT/DELETE | `/api/v1/households/:id` | ✅ | Read/update/delete household |
| GET/POST | `/api/v1/bill-types` | ✅ | List/create bill types |
| PUT | `/api/v1/bill-types/:id` | ✅ | Update tariff and activation |
| POST | `/api/v1/billing/initialize` | ✅ | Batch-create period bills |
| DELETE | `/api/v1/billing/reset/:period` | ✅ | Delete unpaid period |
| PUT | `/api/v1/billing/meter/:id` | ✅ | Update PDAM meters |
| PUT | `/api/v1/billing/pay/:id` | ✅ | Mark as paid |
| GET | `/api/v1/billing/records?period=YYYY-MM` | ✅ | List period records |
| GET | `/api/v1/dashboard?period=YYYY-MM` | ✅ | KPI aggregation |
| GET | `/api/v1/dashboard/periods` | ✅ | List periods with records |

All write routes (households, bill-types, billing, RT rename; 10 routes total) require an admin session; non-admin accounts receive 403 and IDs from another RT return 404. `POST /api/v1/account/email` is self-service for any authenticated user. Email-dependent routes return 503 in explicit no-mail mode. Error responses use `{ ok: false, error, details? }` with `X-Request-Id`. Rate limits return 429 for login (10 failed/15m per IP + 20 failed/15m per account), mail (5/h per IP), and password (20/15m per IP). The per-recipient email throttle (3/h) is separate: over-limit requests return a uniform 202 with delivery suppressed (`[mail] suppressed`), never 429 and never claiming the email was sent.

Read [OPERATIONS.md](OPERATIONS.md) for synthetic setup, production config, no-mail mode, WAL/single connection, build-time API origin, readiness, backup/restore and compatible artifact rollback. Never seed implicitly, remove ledger volumes, or change the datasource provider by editing only a URL.
