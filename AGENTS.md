# AGENTS.md — RT-Billing Admin Dashboard

> Context and instructions for AI coding agents working on this project.

## Project Overview

Monorepo neighborhood billing admin dashboard (npm workspaces). Express REST API + Next.js SPA + SQLite. PostgreSQL/Coolify is a future deployment direction, not the active provider.

## Architecture

- **Monorepo:** `apps/api-server` (Express + Prisma) and `apps/admin-web` (Next.js + Tailwind) — npm workspaces
- **Docs:** [PRD](prd.md) | [Architecture](ARCHITECTURE.md) | [Technical Overview](technical_overview.md) | [Plan](rt-billing-mvp.md) | [Final Decisions](docs/decisions/backend-remediation-final.md) | [Remediation Tracker](docs/decisions/backend-remediation-tracker.md)

## Frontend baseline & freeze (f791fb0)

- **Official baseline:** commit `f791fb0` on `feat/frontend-redesign` (PR #26, open draft, base `main` `53a5528`). Frontend development is frozen for the current scope; full handover in [docs/serah-terima-frontend.md](docs/serah-terima-frontend.md).
- **Do not redesign the frontend** or change its visual identity without the owner's approval.
- **Keep demo/actual mode separation:** `NEXT_PUBLIC_DEMO_MODE` selects the build; demo mode never calls `/api/v1` and stores data only in browser `localStorage`.
- **Run the frontend regression suites after any API contract change** (`npm test`, preview Playwright, typecheck, lint, both builds).
- **Integrate demo-only features into the actual API only after the backend supports them safely.**
- **Do not sacrifice accessibility, performance, or interaction quality.**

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

Copy `.env.example` to `.env` in project root. Required:

```
DATABASE_URL=file:./dev.db
JWT_SECRET=your-secret-key
PORT=3001
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Multi-RT variables (see `.env.example`): `REGISTRATION_OPEN=false` (default), `WEB_URL=http://localhost:3000`, optional `SMTP_URL` and `MAIL_FROM`, and `TRUST_PROXY=0`. In production, `REGISTRATION_OPEN=true` refuses to start unless `SMTP_URL`, `MAIL_FROM`, and an `https://` `WEB_URL` are set. Outside production without SMTP, mail text (including the password link) is printed to the API console.

## Critical Rules

- ✅ **ALWAYS consult all 3 files before work:** `AGENTS.md`, `rt-billing-mvp.md`, `technical_overview.md`
- ✅ **MUST update PROGRESS.md before commits**
- ✅ **Maintain consistency with patterns** described above
- ✅ **Document significant changes** in PROGRESS.md
- ✅ **No purple/violet colors** in the UI
- ✅ **No drop shadows** — Clean SaaS spec uses borders only
- ✅ **Create a dedicated branch** for major code changes
- ✅ **Setiap service data menerima `rtId` pertama dan punya tes isolasi**

## Testing

```bash
npm test                 # Backend + frontend unit + e2e onboarding + consistent-backup tests
npm run typecheck
npm run lint
npm run build
npm -w @rt-billing/admin-web run test:e2e  # Real API + temp SQLite + console mail on :3412/:3413
npm run test:acceptance  # Disposable Podman artifacts + real API/browser/SQLite recovery
```

Frontend unit tests use Playwright fixtures on port 3411. The e2e suite starts a real API on port 3413 with a temporary SQLite database, `REGISTRATION_OPEN=true`, and no SMTP, then reads password links from the API stdout. Do not run frontend tests and `next build` concurrently; both write `apps/admin-web/.next`.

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

Read [OPERATIONS.md](OPERATIONS.md) for synthetic setup, build-time API origin, readiness, backup/restore and compatible artifact rollback. Never seed implicitly, remove ledger volumes, or change the datasource provider by editing only a URL.
