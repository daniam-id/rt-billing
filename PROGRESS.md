# PROGRESS.md — RT-Billing Admin Dashboard

> Track every progress made by AI before GitHub commits. **MUST update before every commit.**

---

## Project Timeline

| Date | Phase | Summary |
|------|-------|---------|
| 2026-06-14 | Planning | PRD finalized, ARCHITECTURE.md written, rt-billing-mvp.md plan created |
| 2026-06-14 | Init | technical_overview.md, AGENTS.md, PROGRESS.md created |
| 2026-06-14 | Refactor | Replaced top Navbar with fixed left Sidebar (w-64) + scrollable main area; mobile slide-out sheet |
| 2026-12-11 | DAN-39 Backend | Atomic SQLite billing transitions, frozen tariff snapshots, validated tariff API, Overdue-only KPI, regression runner and real lint |
| 2026-12-11 | DAN-40 Integration | Integrated DAN-39/DAN-41, SQLite runtime/readiness, explicit synthetic seed, unified tests, real browser/container acceptance and fresh-volume recovery |
| 2026-12-12 | DAN-38 QA follow-up | Recovered reviewed integration 0378144; fixed Inter variable collision after reproducing five failing glyph tests. All 63 regressions, typecheck, lint and builds passed. Compose build/up/health/CRUD/ledger persistence and production Inter at 360/1440px passed on Podman 5.8.2 + task-local podman-compose 1.6.0. Repeated recovery preserved 39 ledger rows in 15.024s. Independent follow-up remains required; no release/deployment approval. |
| 2026-12-12 | DAN-50 GitHub CI | Fast-forwarded main to verified beb55a6. Added the verify job for main pull requests and pushes: Node 20, npm ci, Prisma generate, workspace typecheck and build; read-only contents permission, cancellable concurrency and a 20-minute timeout. No lint step. Clean-clone validation passed; GitHub Actions acceptance is recorded in DAN-50. |
| 2026-12-12 | DAN-52 Render preparation | Added a frontend-only Render Static Site Blueprint using the root npm lockfile, Node 20, browser demo mode and deployments after passing CI. Documented setup, localStorage-only synthetic data and the separately authorized future API path. Exact Render install/build command passed locally on Node 24.15.0; strict workspace types and all 63 regressions passed. Chromium verified demo login/logout, five route deep links/reloads, JS/CSS and 141 same-origin requests without API calls or browser errors; unknown page/asset return 404. Node 20 CI, Render authentication and public URL acceptance remain separate gates; no backend or database deployment is included. |
| 2026-12-12 | DAN-52 review correction | Corrected demo isolation guidance: localStorage belongs to the browser profile and origin, survives logout and is visible to subsequent users of that profile. A fresh profile or cleared site storage is required for isolation. No application behavior changed. |
| 2026-12-12 | DAN-52 Cloudflare preparation | Operator cancelled Render in favor of Pages Direct Upload. Documented the build/upload, credential stop and local/public acceptance procedure; retained render.yaml as historical configuration. Clean demo install passed in 11.06s and production export in 23.74s on Node 24.15.0: 51 files, largest 172830 bytes, generated 404.html present without a custom page. Static login/dashboard/households/JS returned 200 and an unknown path 404; Chromium demo login/reloads passed with 93 same-origin requests and no API calls or page errors. Wrangler 4.173.1 whoami failed: expired session, no API-token/key environment variables. Upload stopped before project creation/deploy; no public URL or deployment ID exists. |
| 2026-12-13 | DAN-52 Pages routing review | Operator authenticated Wrangler; runner confirmed OAuth with pages write access. Reproduced the obsolete catch-all rewrite in the exported artifact: Pages ignored it as an infinite loop while returning 404 for unknown paths. Removed the invalid rule and aligned the frontend Cloudflare README with Direct Upload. Rebuilt demo export in 12.89s: 50 files, largest 172830 bytes, generated 404.html and no stale redirects. Pages emulator returned 200 for login/dashboard/households/JS and 404 for an unknown path; Chromium login, direct navigation, reload and logout passed with 136 same-origin requests, no API calls or browser failures. Public deployment acceptance is recorded on DAN-52. |
| 2026-12-25 | Multi-RT design | Wrote the design for per-RT data separation, self-registration and password recovery in docs/superpowers/specs/2026-12-25-multi-rt-registration-design.md. Revised after review: verified email change, RT rename, link lifetimes and session versioning. Owner approved the design on 2026-12-25. Implementation plan: docs/superpowers/plans/2026-12-25-multi-rt-registration.md. No application code changed yet. |
| 2026-12-25 | Multi-RT Task 1 | Added `Rt` and `PasswordToken` models, per-RT `rtId` isolation across schema, migration, services, routes and auth (`sessionVersion` + `rtId` read from DB), seed and tests. Legacy rows migrate to "RT Pertama"; 36 API tests, typecheck, lint and builds pass. |
| 2026-12-25 | Multi-RT Task 2 | Added `POST /api/v1/bill-types` with a strict create schema, per-RT unique names and `STARTER_BILL_TYPES` for new RTs. 38 API tests, typecheck, lint and builds pass. |
| 2026-12-25 | Multi-RT Task 3 | Added registration/mail env config (`REGISTRATION_OPEN`, `WEB_URL`, `SMTP_URL`, `MAIL_FROM`, `TRUST_PROXY`) with production guards, text-only mailer with console fallback and test transport, email normalization helpers, and email-normalized login. 42 API tests, typecheck, lint and builds pass. |
| 2026-12-25 | Multi-RT Task 4 | Added self-registration, password recovery links and per-IP rate limits: `GET /auth/registration`, `POST /auth/register`, `POST /auth/forgot-password`, `POST /auth/password-link`, `POST /auth/set-password`, account service with hashed one-time tokens and starter bill types, and `createApp({ rateLimits })` with `trust proxy`. 57 API tests, typecheck, lint and builds pass. |
| 2026-12-25 | Multi-RT Task 5 | Added RT profile read/rename (`GET/PUT /api/v1/rt`) and verified email change (`POST /api/v1/account/email`, 24h link, old-email notices, P2002 rollback). 68 API tests, typecheck, lint and builds pass. |
| 2026-12-25 | Multi-RT Task 6 | Added public registration, forgot-password and set-password pages with shared PublicCard and account hooks; login now accepts email or username, links to Daftar/Lupa password, clears the query cache on sign-in, and demo mode explains no account is created. 41 web tests, typecheck, lint and builds pass. |
| 2026-12-25 | Multi-RT Task 7 | Added Pengaturan RT page (rename RT, email change), sidebar RT name and menu, add-bill-type form, zero-rate activation guard, GettingStarted panel, and demo RT/bill-type support without bumping SCHEMA_VERSION. 51 web tests, typecheck, lint and builds pass. |
| 2026-12-25 | Multi-RT Task 8 | Added Playwright e2e onboarding proof (real API + temp SQLite + console mail on :3412/:3413), updated acceptance snapshot/login label, and documented multi-RT model, DB-checked JWT, migration/recovery and manual account recovery. 2 e2e tests pass; full npm test/typecheck/lint/build pass. Acceptance script syntax verified; `npm run test:acceptance` unverified because Podman is absent. |
| 2026-12-25 | Multi-RT final review fixes | Fixed Indonesian validation messages (details-first error extraction, Indonesian email/rate/duplicate-name messages), config test isolation and SMTP/MAIL_FROM guard, legacy @-username login fallback, seed RT reuse on migrated DBs, link inspection email uniqueness, registration rate-limit ordering, noValidate forms and stale docs. 71 API, 52 web, 2 e2e and 2 backup tests, typecheck, lint and builds pass. |
| 2026-12-26 | Impeccable UI/UX polish | Total admin-web polish on `feat/ui-polish`: semantic tokens, icon set, rewritten UI primitives, accessible modals/confirm dialogs, responsive KPI/table layouts, truthful Indonesian landing rewrite, framer-motion removed, demo seed and favicon fixes. 53 web unit + 2 e2e, 72 API, 2 backup tests, typecheck, lint and builds pass; 0 issues across 10 pages × 8 widths. |
| 2026-12-26 | GSAP motion system | Full-app motion audit and refinement on `feat/motion-system`: GSAP 3.15 + `@gsap/react` tokens and plugin setup, route transitions, dialog/drawer timelines, sliding sidebar and tab indicators, FAQ and GettingStarted accordions, one-shot landing reveals, KPI count-up with progress continuity, row stagger and delete exit, QueryStatus pills, icon swap and press feedback. 53 web unit + 2 e2e, 72 API, 2 backup tests, typecheck, lint and builds pass; reduced motion skips every GSAP animation; CLS 0 on landing and ≤0.00004 on app page load. |
| 2026-12-27 | Review fix 1 | Config test harness reads the CJS default export on Node 20; invalid-config tests assert the failing field and message; CI adds lint, Playwright Chromium install and the full test suite. |
| 2026-12-27 | Review fix 2 | Re-registration re-reads the account inside a writer-locked transaction, so a stale pending snapshot cannot overwrite an activated profile; activation uses the same lock. Deterministic regression test added. |
| 2026-12-27 | Review fix 3 | Unified case-insensitive email identity lookup with collision detection across login, reset, registration and email change; legacy mixed-case accounts can reset passwords without duplicate identities. |
| 2026-12-27 | Review fix 4 | Overdue lifecycle derived from the owner's due-date rule (due 10th of next month, Overdue from 00:00 WIB on the 11th); API, filter and KPI consistent; Paid stays Paid; RT isolation tested. |
| 2026-12-27 | Review fix 1 CI pin | Pinned CI verify runner to `ubuntu-24.04` because Playwright 1.57 does not support Chromium on `ubuntu26.04` (`ubuntu-latest`). |
| 2026-12-27 | Public readiness | Revised the A-07 ledger story and responsive GSAP, registration-aware actions, Indonesian admin labels, payment review, static export metadata and origin validation on feat/public-readiness-ui. See verification notes below. |
| 2026-12-27 | Payment test flake | Waited for the failed status check (`Pemeriksaan gagal`) to settle before clearing `recordsError` in admin.spec.ts "response lost after save"; 20/20 repeats, full suite (web 87 + 2 e2e, API 85, backup 2), typecheck, lint and build (15 static pages) pass. |
| 2026-12-27 | Landing finishing | Mobile preview shows one Lunas, one Belum dibayar and one Tunggakan bill first; story arrows clear the next step title; registration CTA falls back to Masuk while status is pending or failing, shows Daftar RT only when open, and uses honest retry copy. Public tests extended; full suite (web 96 + 2 e2e, API 85, backup 2, python 2), typecheck, lint and build (15 static pages) pass. |
| 2026-12-30 | Docs | Approved payment rules: cross-period corrections, received date, instalments; cash balance recorded as long-term vision only |
| 2026-12-30 | Docs | Draft role-based access (Admin, Bendahara, Ketua RT) in docs/hak-akses.md; design only, no backend or migration |
| 2026-12-31 | Docs | Access rules: eight open questions with options, recommendation and consequences in docs/hak-akses.md; awaiting owner decision |
| 2026-12-31 | Docs | Access rules: per-question decision line and account deactivation requirement; design only |
| 2027-01-01 | Optimasi performa frontend | RTBI-41 pada `feat/frontend-redesign` (PR #26): chunk pratinjau dipisah dari produksi, CSS/font per rute, gambar hero responsif, `PreviewRuntime` bermigrasi ke TSX tanpa `htm`, aset tak terpakai dihapus. Transfer produksi turun 11–34% (landing) dan 25–29% (login/dashboard), demo 15%; Lighthouse median naik/turun sesuai rute; 31 pratinjau + 109 produksi + 2 e2e + 86 API + 3 unit + 4 Python lulus; Firefox 64 tes lulus. |
| 2027-01-01 | Pembekuan frontend | RTBI-43: baseline resmi `f791fb0` (PR #26 draft) disetujui pemilik dan dibekukan; dokumen serah terima `docs/serah-terima-frontend.md` ditambahkan; `AGENTS.md`, `technical_overview.md`, dan `PROGRESS.md` diperbarui (docs-only). |
| 2027-01-02 | Docs (R0) | PR #25 docs revised per final owner decisions D-01..D-26 (2 Jan 2027): access matrix D-03 and resolved questions in docs/hak-akses.md, payment/receipt rules D-01/D-02/D-07/D-14/D-15 in docs/rancangan-kuitansi.md, cash balance deferred in docs/visi-saldo-kas.md; canonical doc docs/decisions/backend-remediation-final.md; planned, not implemented |
| 2027-01-02 | R0 Docs | Final decisions D-01..D-26 recorded (2 Jan 2027); 62-finding tracker added; PR #25 docs revised and PR #27 corrected; R1 pending |
| 2027-01-02 | R1 Backend | R1.1–R1.9 selesai dan terverifikasi pada `remediasi/r1` @ `1468caed` (draft PR #29); R0/R1 gate PASS; produksi tetap NO-GO; R2 berikutnya |
| 2027-01-02 | R1.5 Integration | Lima PR sumber (#29, #26, #25, #27, #28) diintegrasikan ke `integration/r1.5-baseline`; T-01..T-06, integration record, status integrasi tracker, sinkronisasi AGENTS/technical_overview, entri R1.5; regresi penuh, API nyata, visual/a11y, keamanan, benchmark, audit dependensi lulus; verifikasi independen Wave C PASS (RTBI-66/67/68); perbaikan R66-01..R66-09; branch di-push ke origin; draft PR ditangani Captain; belum di-merge/di-deploy |
| 2027-01-03 | G1 Baseline Consolidation | PR #30 di-squash-merge ke `main` `60a29d64` (tree `9c24d833` == `d68bae54`; frontend `917c21d7`); CI #73 run 53319324866 lulus 8m45s (verify 8m41s, 1 warning Node 20); PR #25–#29 terverifikasi COVERED dan ditutup superseded dengan komentar (branch dipertahankan); verifikasi independen G1 PASS (RTBI-70); docs-only PR; backlog R5 Node.js 20; produksi tetap NO-GO |

---

## Completed

### Phase: Planning & Documentation
- [x] PRD v1.0.0 finalized (`prd.md`)
- [x] System architecture documented (`ARCHITECTURE.md`)
- [x] MVP implementation plan created (`rt-billing-mvp.md`) — 9 tasks, 4 priority tiers
- [x] Technical overview generated (`technical_overview.md`)
- [x] AGENTS.md created with project context and conventions
- [x] PROGRESS.md initialized

### Phase: Implementation
- [x] **Task 1: Monorepo Scaffold** — pnpm workspace root, both app `package.json`/`tsconfig`, `.env.example`, `.gitignore`
- [x] **Task 2: Prisma Schema + Seed** — 4 models (User, Household, BillType, BillRecord) with composite unique/index; bcryptjs-hashed admin + 3 bill types + 5 households seed
- [x] **Task 3: Express + Auth + Middleware** — Zod env config (auto-detect .env in root/cwd/local), JWT auth guard, Zod validate wrapper, global error handler, `POST /api/v1/auth/login`
- [x] **Task 4: Billing & Household API** — initialize/reset/meter/pay endpoints, household CRUD, dashboard KPI aggregation, periods list
- [x] **Task 5: Frontend Scaffold + Auth** — Next.js layout with Inter font, Zustand auth store (localStorage persistence), Axios with JWT interceptor, TanStack Query provider, login page
- [x] **Task 6: Dashboard + KPI + Transactions** — PeriodSelector, KPIGrid (4 cards), TransactionTable with status/type/search filters, Dashboard page wiring it all
- [x] **Task 7: Meter Editor + Households** — inline MeterEditor for PDAM rows (client+server validation), HouseholdTable with create/edit/delete modal, `/households` page
- [x] **Task 8: Docker Compose + Dockerfiles** — root multi-stage Dockerfile (api + nginx-served static web), `docker-compose.yml` with postgres+api+web healthchecks, nginx.conf for SPA routing, `.dockerignore` files
- [x] **Task 9: Navbar + Polish + Route Guards** — Navbar with active-tab highlight + logout, `(app)` route group with ProtectedShell, ErrorBoundary in root layout, `/invoices` and `/ledger` pages
- [x] **Refactor: Sidebar Layout** — Replaced top Navbar with fixed left Sidebar (`w-64 h-screen`, `bg-canvas border-r border-border`), scrollable `<main>` on the right, mobile slide-out sheet via hamburger. Active route uses `bg-blue-50` + 3px brand left bar. User/Logout pinned to bottom of sidebar. Files: `Sidebar.tsx` (new), `ProtectedShell.tsx` (rewritten), `Navbar.tsx` (deleted).

### Historical adaptations (superseded operational guidance)
- SQLite was selected during initial development. DAN-40 retains it across current schema, migrations and Compose; PostgreSQL requires a separately authorized migration, not a provider/URL edit.
- Switched `bcrypt` → `bcryptjs` (pure JS, no native compile needed for gcc/python).
- Created `.env` files in `apps/api-server/` and `apps/admin-web/` (gitignored) from `.env.example`.

### Smoke test (live)
- [x] `GET /health` → 200 OK
- [x] `POST /api/v1/auth/login` → 200 + JWT
- [x] Unauth `GET /api/v1/households` → 401
- [x] Auth `GET /api/v1/households` → 5 records (Budi Santoso, Siti Aminah, Joko Widodo, Dewi Lestari, Ahmad Fauzi)
- [x] `POST /api/v1/billing/initialize` for 2026-06 → 12 records (4 active × 3 bill types), totalBilled = IDR 300,000
- [x] Re-initialize 2026-06 → 409 Conflict
- [x] `PUT /api/v1/billing/pay/:id` → paymentStat="Paid", paidAt set; dashboard updates to totalCollected=50000, collectionRate=0.1667
- [x] `GET /api/v1/dashboard?period=2026-06` → correct KPI aggregation
- [x] `GET http://localhost:3000/login/` → serves HTML with title "RT-Billing Admin", "Sign in" form
- [x] Both servers listening: API :3001, Web :3000

---

## File Manifest

```
RT-Billing/
├── package.json                          # pnpm workspace root
├── pnpm-workspace.yaml
├── docker-compose.yml
├── Dockerfile                            # Multi-stage: api + static web (nginx)
├── .env.example
├── .gitignore
├── .dockerignore
├── apps/
│   ├── api-server/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── .gitignore
│   │   ├── .dockerignore
│   │   ├── prisma/
│   │   │   ├── schema.prisma             # User, Household, BillType, BillRecord
│   │   │   └── seed.ts                   # admin/admin123, 3 bill types, 5 households
│   │   └── src/
│   │       ├── index.ts                  # Express bootstrap
│   │       ├── config/env.ts             # Zod-validated env
│   │       ├── lib/prisma.ts             # Singleton Prisma client
│   │       ├── middleware/
│   │       │   ├── auth.ts               # JWT guard
│   │       │   ├── validate.ts           # Zod request wrapper
│   │       │   └── errorHandler.ts       # Global handler (HttpError, Zod, Prisma)
│   │       ├── services/
│   │       │   ├── auth.service.ts
│   │       │   ├── household.service.ts
│   │       │   ├── billing.service.ts    # initialize/reset/meter/pay
│   │       │   └── dashboard.service.ts  # KPI aggregation
│   │       ├── routes/
│   │       │   ├── auth.ts               # POST /login (public)
│   │       │   ├── households.ts         # CRUD
│   │       │   ├── billing.ts            # initialize/reset/meter/pay/records
│   │       │   └── dashboard.ts          # GET /?period, GET /periods
│   │       └── types/index.ts            # HttpError, ApiResponse helpers
│   │
│   └── admin-web/
│       ├── package.json
│       ├── tsconfig.json
│       ├── next.config.js                # output: 'export'
│       ├── tailwind.config.ts            # Clean SaaS tokens
│       ├── postcss.config.js
│       ├── next-env.d.ts
│       ├── nginx.conf                    # SPA routing
│       ├── .gitignore
│       ├── .dockerignore
│       └── src/
│           ├── app/
│           │   ├── layout.tsx            # Root: Inter, Providers, ErrorBoundary
│           │   ├── providers.tsx         # QueryClientProvider + AuthHydrator
│           │   ├── login/page.tsx        # Public
│           │   └── (app)/                # Protected route group
│           │       ├── layout.tsx        # ProtectedShell
│           │       ├── page.tsx          # Dashboard
│           │       ├── households/page.tsx
│           │       ├── invoices/page.tsx
│           │       └── ledger/page.tsx
│           ├── components/
│           │   ├── Navbar.tsx
│           │   ├── ProtectedShell.tsx
│           │   ├── ErrorBoundary.tsx
│           │   ├── KPIGrid.tsx
│           │   ├── PeriodSelector.tsx
│           │   ├── TransactionTable.tsx
│           │   ├── MeterEditor.tsx
│           │   ├── HouseholdTable.tsx
│           │   └── ui/
│           │       ├── index.tsx         # Button, Input, Select, Badge, Th, Td, EmptyState
│           │       └── Modal.tsx
│           ├── context/
│           │   ├── useAuthStore.ts       # Zustand + localStorage
│           │   └── AuthHydrator.tsx
│           ├── hooks/
│           │   ├── useBilling.ts         # useDashboard, useBillingRecords, usePeriods
│           │   ├── useMutations.ts       # initialize, reset, markPaid, updateMeter
│           │   └── useHouseholds.ts
│           ├── lib/
│           │   ├── axios.ts              # Axios + JWT interceptor + 401 redirect
│           │   └── queryClient.ts
│           └── styles/globals.css        # Tailwind + Clean SaaS resets
```

---

## Next: Phase X Verification

After `npm install` and `docker compose up --build`, run:
- [ ] `npm -w @rt-billing/api-server run build` — must compile clean
- [ ] `npm -w @rt-billing/admin-web run build` — must compile clean
- [ ] `curl -X POST http://localhost:3001/api/v1/auth/login -d '{"username":"admin","password":"admin123"}' -H 'Content-Type: application/json'`
- [ ] Smoke test initialize → meter → pay → dashboard flow
- [ ] UI audit: no shadows, white canvas, slate borders, Inter font, dense tables
- [ ] No purple/violet hex codes

---

## Pending (from rt-billing-mvp.md)

- [ ] Task 1: Monorepo Scaffold + Workspace Config
- [ ] Task 2: Prisma Schema + Seed Script
- [ ] Task 3: Express Server + Auth + Middleware
- [ ] Task 4: Billing & Household API Routes
- [ ] Task 5: Frontend Scaffold + Auth Layer
- [ ] Task 6: Dashboard + KPI Grid + Transaction Table
- [ ] Task 7: PDAM Meter Editor + Household Management
- [ ] Task 8: Docker Compose + Dockerfiles
- [ ] Task 9: Navbar + Polish + Route Guards
- [ ] Phase X: Final Verification

---

## Bug Fixes

### DAN-39: ledger, tariff and financial contract

- SQLite remains the actual provider (Prisma 5.22.0); PostgreSQL/Coolify remains a deployment direction, not a provider switch in this change.
- Initialize, reset, meter and pay acquire the SQLite writer lock before reading eligibility and finish in one transaction. Concurrent initialize returns a controlled 409; reset either deletes the entire unpaid period or rejects it. A payment after a winning reset returns 404.
- Paid records reject meter/amount/notes edits (409), and replay preserves the original amount and timestamp. Variable payment requires two bounded, integral, ordered meter readings and an amount consistent with the frozen tariff. Raw SQLite readings are validated before payment because Prisma Int reads truncate legacy fractional values.
- New `ratePerUnitSnapshot` (Decimal serialized as a string) and `chargeTypeSnapshot` freeze calculations from initialization, including unpaid records. Migration `20261211024000_ledger_tariff_snapshot` preserves existing ledger fields verbatim and copies the current BillType tariff/type into legacy snapshots. Historical tariff provenance was never stored and cannot be reconstructed; legacy totals are not recalculated. Inconsistent unpaid legacy variable records require explicit valid meter entry before payment.
- Authenticated `GET /api/v1/bill-types` and `PUT /api/v1/bill-types/:id` expose tariff/activation changes. PUT accepts only `ratePerUnit` (decimal string or number) and `isActive` (boolean); it cannot change charge metadata. New tariffs apply to future initialization. Envelopes remain `{ok:true,data}` / `{ok:false,error,details?}`. Pay includes `id`, `paymentStat`, `paidAt`, `totalAmount`; `GET /billing/records?period=YYYY-MM` confirms a lost-response replay.
- All period inputs enforce YYYY-MM with months 01-12; array/object query values return 400. Dashboard arrears now sum only Overdue, with separate `paidCount`, `pendingCount`, and `overdueCount`. Composite uniqueness and both Restrict relations are retained and exercised against live synthetic databases.
- Money arithmetic uses Prisma Decimal, never binary-float multiplication. Rates and per-record amounts are limited to 0..999999999.99 with at most two fractional digits; values outside the range/precision are rejected without rounding or mutation. This keeps at most 11 significant decimal digits within SQLite NUMERIC round-trip precision and follows the pre-existing two-digit KPI presentation. Meters are 0..2147483647 (Prisma Int); multiplication overflow is rejected. KPI sums accumulate in Decimal and retain the numeric response contract, rejecting absolute totals above 9999999999999.99 (15 significant digits) with 422 so the JSON number preserves cents. These technical bounds were raised on the task for lead/business review; existing data is not reset or silently normalized.
- Real ESLint replaces the placeholder. `tsconfig.build.json` preserves `node dist/index.js`; strict typecheck also covers seed/tests, fixing the previous rootDir/include conflict. `createApp()` is exported from `src/app.ts` without listening; the start entry remains `src/index.ts`. JWT checks verify HS256 and required identity/expiry claims. Error responses/logs no longer expose raw Prisma query details.
- Regression runner: `npm -w @rt-billing/api-server test` (Node test runner + existing tsx). Disposable synthetic SQLite databases and loopback ephemeral HTTP ports only; workers use separate processes/Prisma connections. Coverage includes auth/session, household CRUD/Restrict, both pay/reset orders and races, meter/pay races and replay, active cross-product initialization, legacy migration preservation, decimal limits, malformed inputs, tariffs and mixed-status KPI. Run `npm -w @rt-billing/api-server run typecheck`, `run build`, and `run lint` for the companion checks.
- Minimum new direct lint declarations reuse versions already in the root lock: eslint 8.57.1 and @typescript-eslint/parser/eslint-plugin 8.61.0. Root package-lock is intentionally unchanged for lead integration; `npm ci --workspace @rt-billing/api-server --include-workspace-root=false --ignore-scripts` was verified with the existing lock. No real database, shared .env, production, merge or deployment was used.
- Verification on Node 24.15.0 / SQLite 3.45.0: 25 tests passed, zero failures; strict typecheck, build, ESLint, Prisma validation and diff whitespace checks passed. Baseline reproductions had six ledger/KPI failures, three process-race failures, HTTP array-period/Restrict/tariff failures and the legacy fractional-meter payment defect. A final boundary probe caught cent loss below Number.MAX_SAFE_INTEGER cents; the conservative numeric KPI range is now explicitly tested at and above its threshold. Acceptance is scoped to this SQLite backend; lead integration and independent QA use the delivered commit.

---

## Notes

### Impeccable UI/UX polish (2026-12-26)

- Scope: `apps/admin-web` only, branch `feat/ui-polish`; API, business logic, data model and routes unchanged. No dark mode exists in the app, so light mode was polished and the limitation recorded.
- Design system: added semantic Tailwind tokens (success/danger/warning/brand soft and border, `text.muted` #64748B, 12/13/16 type scale, motion keyframes), global focus-visible outline, selection, thin scrollbars, select chevron, dialog backdrop and reduced-motion handling. Added a consistent 1.75-stroke SVG icon set and rewrote `components/ui` primitives (Button variants incl. danger-solid, Input/Select with `aria-invalid`, Badge with dot and amber Pending, Th/Td, EmptyState, Alert with inline variant, Spinner, PageHeader).
- Components: Modal supports dialog/drawer variants, close icon, `[data-autofocus]`→input→button focus priority, scroll lock and animations; new ConfirmDialog replaces native confirm for household delete and period reset; Sidebar has icons, brand mark, avatar initials, brand-soft active state and mobile drawer; ProtectedShell adds skip link and mobile top bar; KPIGrid uses 1/2/4-column responsive grid with progress bar and id-ID percent; TransactionTable/HouseholdTable add filters, status badges, skeletons, field validation, responsive columns and compact mobile actions; MeterEditor is compact with secondary/primary save and paid read-only state; public pages, error boundary and all app pages were aligned to the new primitives.
- Landing: rewrote hero, preview tabs, asymmetric features, trust, FAQ accordion, CTA and footer in truthful Indonesian; removed fake claims/stats/testimonial and the AI Agent feature; removed `framer-motion` from code, `package.json` and `package-lock.json`; added `lang="id"`, metadata and `icon.svg` favicon.
- Fixes: demo seed now gives paid PDAM records final meters and totals; `formatDateTime` added for ledger paid-at; household delete test updated for ConfirmDialog.
- Verification: `npm test` passed (API 72, backup 2, admin-web 53 unit + 2 e2e), `npm run typecheck`, `npm run lint`, `npm run build` passed. Custom browser audit: 0 issues across 10 pages × 8 widths (320–1920) for overflow, contrast, unnamed controls, touch targets, heading order, duplicate IDs, console errors, focus-visible and reduced motion; 23/23 functional smoke checks passed. Impeccable `detect` (changed/src/layout/type) and URL detect at 390px returned `[]`; `measure align` at 1440px returned 0 findings on all public pages. `npm run test:acceptance` remains unverified because Podman is absent.
- Evidence: BEFORE/AFTER screenshots under `~/.capy/artifacts/captain-rt-billing/renders/ui-polish/`; full report at `~/.capy/artifacts/captain-rt-billing/reports/ui-polish.md`.

### Multi-RT final review fixes (2026-12-25)

- Indonesian validation errors: `getErrorMessage` now prefers the first string in `details` field errors before the envelope `error`; `validate` uses the first Zod issue message as the envelope error; `emailSchema` says `Email tidak valid`; the new add-bill-type form validates rates as 0–999999999.99 with at most two decimals using Indonesian messages (the old rate form stays English); `createBillType` catches P2002 and returns 409 `Nama iuran sudah dipakai`; `billTypeCreateSchema` field messages are Indonesian.
- Config safety: `tests/config.test.ts` sets explicit base values for `NODE_ENV`, `REGISTRATION_OPEN`, `WEB_URL`, `SMTP_URL`, `MAIL_FROM` and `TRUST_PROXY` and uses empty strings instead of deleting keys, so a developer `.env` cannot leak into assertions. `env.ts` now requires `MAIL_FROM` whenever `SMTP_URL` is set, including production with registration closed.
- Minor fixes: login falls back to the raw username when the normalized lookup misses, so legacy usernames containing `@` with uppercase still log in; the seed reuses the existing `demo-admin` RT instead of creating a second RT on a migrated database; `inspectLink` returns a non-consuming 400 when an email-change target is already taken; `requireRegistrationOpen` runs before the mail limiter on `/auth/register`; the new public/settings forms use `noValidate`.
- Tests and docs: added `tests/errors.spec.ts` for `getErrorMessage` details handling, API assertions for Indonesian validation and duplicate-name messages, a legacy `@`-username login test, a seed replay test on a migrated RT, and a config test for `SMTP_URL` without `MAIL_FROM`. Updated stale lines in `rt-billing-mvp.md`, `technical_overview.md` and `scripts/acceptance.mjs`. Full `npm test`, typecheck, lint and build pass.

### Multi-RT Task 8 (2026-12-25)

- Added `apps/admin-web/playwright.e2e.config.ts` (web on 3412, API on 3413, output under ignored `test-results/e2e`) and `apps/admin-web/e2e/onboarding.spec.ts` with global setup/teardown. The setup creates a temp SQLite database, runs `prisma migrate deploy`, starts the real API with `REGISTRATION_OPEN=true` and no SMTP, captures API stdout to a temp log, waits for `/health`, and removes the temp directory and API process in teardown. Tests read password links from the captured mail output.
- `onboarding.spec.ts` proves two flows: a new RT registers, sets a password, activates Iuran Keamanan at 50000, adds warga A-01, initializes its first period (one Rp 50.000 bill, GettingStarted panel gone), and a second RT with the same house number and period sees only its own resident; handover changes the officer email, the new officer sets a new password, the old password is rejected, the new login works, and the old session is redirected to login.
- `apps/admin-web/package.json` adds `test:e2e` and runs it after the unit Playwright suite in `test`. `scripts/acceptance.mjs` snapshot now includes `Rt` and `PasswordToken`; `scripts/acceptance-browser.py` uses the new `Email or username` login label. Both pass syntax checks (`node --check`, `python3 -m py_compile`). `npm run test:acceptance` remains unverified because Podman is absent on this machine.
- Updated `AGENTS.md` (API table, DB-checked auth pattern, `rtId`-first service/isolation rule, env vars, testing), `OPERATIONS.md` (new variables, third migration, one-time re-login, backup rollback, legacy accounts without email, manual recovery procedure using `passwordHash = '!'`), `ARCHITECTURE.md`, `technical_overview.md`, and `rt-billing-mvp.md` (multi-RT model and non-stateless JWT).
- Review fix: the e2e API now runs with `NODE_ENV=test`, so `env.ts` skips local `.env` files and morgan request logs stay out of the captured mail log; console mail still prints outside production and rate limits remain active.

### Multi-RT Task 7 (2026-12-25)

- Added `/pengaturan` with `useRt`, `useRenameRt` and `useRequestEmailChange` (`queryKey: ['rt']`). Renaming updates the `['rt']` cache so the sidebar shows the new name without reload; email change shows the API confirmation, keeps the current email visible, and a wrong password leaves the session intact. In demo mode the email section only explains that the feature is unavailable.
- Sidebar adds `Pengaturan RT` and shows the RT name under the brand. Invoices & Rates adds `Tambah jenis iuran` above the rate list (`useCreateBillType`, duplicate 409 mapped to `Nama iuran sudah dipakai.`), and both edit and add forms block activating a zero rate with `Isi tarif lebih dari 0 sebelum mengaktifkan.` without sending a request.
- `GettingStarted` uses `usePeriods`, `useBillTypes` and `useHouseholds`: visible only when periods is an empty array, hidden when periods has entries or the query fails, and marks rates/households steps done when an active rate > 0 or an Active household exists.
- `demoDb` stores `rtName` (default `RT Demo` for old data, `SCHEMA_VERSION` stays 2), adds `renameRt` and `createBillType`; `demoAdapter` answers `GET/PUT /api/v1/rt`, `POST /api/v1/account/email` (unavailable explanation) and `POST /api/v1/bill-types`.
- `tests/settings.spec.ts` covers rename/sidebar, email-change error and confirmation, bill-type creation/duplicate, zero-rate activation guard and GettingStarted states; `tests/demo.spec.ts` covers local RT rename persistence, old-data default and bill-type creation; `tests/admin.spec.ts` adds `/pengaturan/` to its route loops and `/rt` to its fixture.

### Multi-RT Task 6 (2026-12-25)

- Added `/daftar`, `/lupa-password` and `/buat-password` public pages, shared `PublicCard`/`DemoNotice`, and `useAccount` hooks (`useRegistration`, `useRegister`, `useForgotPassword`, `usePasswordLink`, `useSetPassword`). The set-password page reads the token from the URL hash, removes it with `history.replaceState`, shows the RT name and email from `POST /auth/password-link`, validates 12 characters/72 bytes and confirmation before sending, then clears the auth session and query cache before redirecting to `/login`.
- Login now labels the field `Email or username`, starts empty outside demo mode (`admin` in demo), links to `Daftar` and `Lupa password`, and clears `queryClient` before storing the new session. `isDemo` is exported from `lib/axios`; demo mode renders an explanation that no account is created with a `Coba demo` link to `/login/` on all three public pages, and `demoAdapter` answers the new auth endpoints.
- `tests/account.spec.ts` covers registration double-submit, closed registration, forgot-password confirmation, set-password session clearing, client password validation, invalid links, 360px layout/labels and login links; `tests/admin.spec.ts` updated for the new login label and second-login username fill.

### Multi-RT Task 4 (2026-12-25)

- `src/services/account.service.ts` adds `rtNameSchema`, `passwordSchema`, `registerSchema`, `register`, `requestPasswordLink`, `issueLink`, `inspectLink` and `setPassword`. Tokens are 32 random bytes (base64url); only SHA-256 hex is stored. Links point to `${WEB_URL}/buat-password/#token=<token>` and live 24h for accounts without a password (including forgot-password) and 1h for active accounts. Registration creates the RT, user, three inactive zero-rate starter bill types and token in one transaction; a P2002 race retries once through the existing-email path. Re-registering a pending email replaces the manager name, RT name and WhatsApp and invalidates the old link; an active email changes nothing and receives a password link. `setPassword` hashes before the transaction, requires exactly one unexpired matching token, increments `sessionVersion` and deletes all account tokens.
- `src/lib/rate-limits.ts` builds per-`createApp` limiters (login 10 failures/15m with successful requests skipped, mail 5/hour, password 20/15m) and answers 429 with `{ ok: false, error: 'Terlalu banyak percobaan. Coba lagi nanti.' }`. `createApp` accepts `{ rateLimits?: Partial<RateLimits> }` and sets `trust proxy` from `env.TRUST_PROXY`.
- `src/routes/auth.ts` adds `GET /auth/registration`, `POST /auth/register` (403 `Pendaftaran segera dibuka` when closed), `POST /auth/forgot-password`, `POST /auth/password-link` and `POST /auth/set-password`. Register and forgot-password always return the same 202 message; inspecting a link does not consume it.
- `tests/account.test.ts` covers registration, link lifetime/expiry/reuse, active and pending email paths, concurrent registration, session invalidation, closed registration, mail failure logging, RT name/WhatsApp validation and rate limits.

### Multi-RT Task 3 (2026-12-25)

- `env.ts` adds `REGISTRATION_OPEN` (default `false`, only `true`/`false`), `WEB_URL` (default `http://localhost:3000`, trailing slashes stripped), optional `SMTP_URL`/`MAIL_FROM` (empty treated as unset), and `TRUST_PROXY` (default `0`). Production with open registration refuses to start unless `SMTP_URL`, `MAIL_FROM` and an explicit `https://` `WEB_URL` are set.
- `src/lib/mailer.ts` sends text-only mail through nodemailer when `SMTP_URL` is set; otherwise non-production logs the message text to the console and production logs `[mail] not configured` without content. Send failures log only the error name, and `sendMail` never throws or blocks. `setMailTransport` lets tests capture mail.
- `src/lib/identity.ts` exports `normalizeEmail` (trim + lowercase) and `emailSchema` (normalized, max 254). Login normalizes the username only when it contains `@`, so legacy usernames stay unchanged.
- Added `nodemailer@^8`, `express-rate-limit@^8` and `@types/nodemailer@^8`; documented the five variables in `.env.example` and passed them through `docker-compose.yml`.

### Multi-RT Task 1 (2026-12-25)

- Schema and migration `20261225120000_multi_rt`: `Rt`, `PasswordToken`, `rtId` on `User`/`Household`/`BillType`/`BillRecord`, composite uniqueness per RT, and composite `BillRecord` foreign keys to `(id, rtId)` so the database rejects mixed-RT bills. Legacy rows are assigned to one `Rt` (`rt-pertama`, "RT Pertama") without changing legacy column values; an empty database gets no `Rt`.
- Every data service takes `rtId` as its first parameter; routes pass `req.user!.rtId` from `requireAuth`, which loads the user from the database and rejects missing users or mismatched `sessionVersion`. JWT claims are `{ userId, username, role, sessionVersion }`; `rtId` is never read from URL, body or query.
- Login rejects missing accounts and null `passwordHash` with the same 401 response while still running a cost-12 bcrypt comparison; non-credential errors propagate to the error handler.
- Seed creates `demo-rt` ("RT Demo") and upserts bill types/households by their new composite keys without overwriting existing rows. Tests use `rt-test`; worker commands keep their shape and call services with `rt-test`.

### DAN-40 integrated runtime and recovery (2026-12-11)

- Integrated backend deliverable `094c6b3eff8044ee3dce89f6757824712cefad53` and official frontend patch from `f443893c730541d0785cfb37886f94784c669dd9` on baseline `b4178fd6553dcf5b7be00695d0bc3387737435df`. Work stayed in the native managed isolated workspace; no production/shared ledger access, main merge or deployment.
- Compose uses root `api`/`web` targets, nginx port 80, a persistent SQLite volume and loopback host ports. Static API origin is a build argument, demo mode is disabled in the image. DB readiness returns 503 on a missing schema. Startup runs migrations only; explicit non-production seed requires a supplied password and never overwrites existing rows. The API image includes the TypeScript configuration required by its seed command.
- Added backend seed/readiness regressions and a consistent SQLite online backup utility with WAL/overwrite protection tests. Root `npm test` includes backend, frontend and backup tests; resolved duplicate script keys that previously omitted backup tests. Documented setup, single-writer trade-offs, immutable artifacts, fresh-volume restore and compatible rollback in OPERATIONS.md; updated technical overview to match code.
- Fresh combined regression: frontend 28/28, backend 28/28, WAL backup 2/2; typecheck, real ESLint and both builds passed. An initial test run collided with a concurrent Next build, then an orphan test server occupied 3411; stopped only the verified task-owned process and reran sequentially, all green. Do not run build and frontend tests against the same `.next` concurrently.
- Final continuation verification (11 December 2026, run `a8834a12-073a-4d5e-9d5c-45f8aa51e36c`): both root Dockerfile targets built with Podman. API reused matching cached layers; web recompiled the static export. Final images: API `b2dafdc5226a424910cd3d1811f51e3ed86dc5f812ee7f46fffdf0fbd29f50ae`, web `1c1c20e3e831ec5ee5fa282850ef5fdb75403f28ddd2d41b69bdf6411dd7e8e7`, compatible rollback API `4c46f2773bfcc90750917bbe63dbc450751f4f10760e50aa46592b420d138556`. Seven disposable acceptance groups passed. Browser login/reload/logout, dashboard and household mutation used real API origin `http://127.0.0.1:3411`; initialization concurrency, historical tariff, meter/pay replay/reset/KPI and restart persistence passed.
- Final backup at `2026-12-11T14:41:18.531Z` (21:41:18 WIB), SHA-256 `1acea81ce545791c4cf4231334ba6ceb2a51e058e26955b4f2d57c10062523da`: fresh restore matched all columns and migration history for 24 ledger rows, 3 types, 6 households, 1 user and 2 migrations. Recovery from stopping API through restored readiness and critical checks: 13.568 seconds. One deliberately post-backup household omitted, zero ledger rows lost. This supersedes earlier recovery measurements for the final artifact pair; it is synthetic evidence, not business RTO/RPO. Compatible rollback uses distinct artifacts with the same ledger business code/schema; business-code downgrade to baseline main is not validated.
- Final run repeated all 58 regressions, strict typecheck, real ESLint and both builds successfully. Initial frontend execution failed because Chromium was missing; Python Playwright 1.57.0 and Chromium were restored only in task-local temporary storage, then the complete command chain passed. Host Node 24.15.0/Podman 5.8.2; API image Node 20.20.2/Prisma 5.22.0/SQLite 3.45.0; Python backup runtime SQLite 3.47.2. Builds emitted an outdated Browserslist-data warning.
- Docker Compose execution remains unverified because the host has no Compose provider; no global tooling was installed. The API image build used cache, not a cache-free rebuild. Storage remains constrained; no unrelated containers/images/volumes were removed. Final acceptance containers and synthetic volumes were removed; image IDs and downloadable task evidence remain the handoff.
- Existing independent QA DAN-42 remains the verdict gate. This integration does not claim an independent review or approval to merge/deploy. Minor follow-up: align frontend rate-form range/precision hints with backend bounds (invalid values already fail visibly without saving).
- Acceptance evidence and the fixed source revision/patch are deliverables on DAN-40 for existing QA. Keep owner/deadline 12 December 2026 12:00 WIB, QA owner/timebox/deadline and all release gates unchanged. Cumulative active time from interrupted runs cannot be reconstructed reliably here; the two-hour lead timebox risk remains escalated, with no scope reduction or extra budget implied.

- PR #10 review follow-up: `[mail] failed` log now carries recipient and subject so failed sends are traceable; generic P2002 409 message is Indonesian like the other new errors; OPERATIONS.md states the rate-limit store is in-memory (resets on restart, per process). Verified: API 71/71 tests, typecheck, lint.

- PR #10 review follow-up 2 (OpenCodeReview medium/high findings): `inspectLink` rejects an `email` token with no `newEmail`; `SMTP_URL` must start with smtp:// or smtps://; `useRt` is gated on an authenticated user so the Sidebar stops firing `/rt` while logged out; `getErrorMessage` recurses into nested `fieldErrors` and maps network failures to an Indonesian message; Playwright e2e setup records the API child exit via listeners and shares one `stopApi` helper (wait + SIGKILL) with teardown, so stale cleanup no longer deletes the temp dir before the old API exits; teardown tolerates a corrupt state file. Checked and closed two findings as false positives: Prisma enables `foreign_keys` on every SQLite connection (verified `PRAGMA foreign_keys` = 1 and that an orphan `Household.rtId` insert fails with FOREIGN KEY constraint failed), and the `User_username_key` unique index already existed in the init migration so no dedupe step is needed. `buat-password` restores the token fragment to the URL when link inspection fails so a reload retries the link; `daftar` blocks empty submits before hitting the mail rate limit. Verified: API 72/72, admin-web 53/53, typecheck, lint.

- PR #10 review follow-up 3: `buat-password` sets a `saved` ref after a successful `set-password` so the restore-on-error effect no longer rewrites `#token=...` after `queryClient.clear()` refetches the consumed token, which had kept the e2e onboarding flows on `/buat-password/` instead of `/login/`. Verified: e2e onboarding 2/2, full suite, typecheck, lint, build.

- Branch convention: create dedicated branch before major code changes
- Plan file: `rt-billing-mvp.md` is the source of truth for task status
- Update this file **before every commit** with what was changed and why

### Anti-Slop audit and UI refinement (2026-12-26)

- Added `DESIGN.md` with the paper-ledger identity, Design Read, dials ENERGY 1 / RHYTHM 2 / MOTION 2, light-only theme reason (R-21), palette and control-border contrast rules, typography, spacing, component rules, icon set, identity motif (house-number plates and ruled ledger rows), and one-line R-31 reasons for the major decisions.
- Removed every em dash from UI copy, metadata, aria-labels, placeholders, and comments; replaced with commas, periods, colons, or honest labels. Removed fake browser chrome from the landing previews, replaced fake names with `Warga A-01` placeholders, removed the fabricated trend line, and labeled every preview as illustration data. The landing previews now mirror the real dashboard summary panel.
- Landing composition: asymmetric hero, product tour with a left heading and right panel, asymmetric feature cards with labeled worked examples, ruled workflow list with mono step numbers and outcomes, ruled guarantees list, centered FAQ with a divided list, closing band, and a three-group footer. Removed decorative button arrows, uppercase tracking labels, and the 3-step round-icon template.
- App UI: dashboard KPI row is now one summary panel with Collected as the focal figure and three supporting rows; sentence-case table headers and KPI labels; control borders use `#7C8A9E` (3.5:1 on white) while structural rules keep `#E2E8F0`; 44px touch targets up to `lg`; base-layer `cursor: pointer` and disabled `not-allowed`; global reduced-motion rule; per-route metadata titles; `PublicCard` and `ProtectedShell` landmarks; `ErrorBoundary` uses `main`; accessible names for icon buttons; removed unused `IconArrowRight` and `IconPercent`.
- Demo data uses honest placeholders (`Warga A-01`, `0812-0000-0001`, `Jl. Contoh No. 1`). Code comment hygiene: removed restating comments in API routes/app/types/prisma/validate and admin axios, shortened the auth hydration note, and removed section-label comments in demoDb/demoAdapter while keeping the comments that explain constraints.
- Verification: `npm run typecheck`, `npm run lint`, `npm run build` passed; `npm test` passed (admin-web 53 unit + 2 e2e, API 72, backup 2); browser verification 29/29 at 1440/1024/768/390/320 with no horizontal overflow, no unnamed/unlabeled controls, no sub-44px mobile targets, keyboard/Escape/focus-return checks, reduced-motion check, and contrast checks for all palette pairs. Screenshots are under `~/.capy/artifacts/captain-rt-billing/renders/antislop/`.

### GSAP motion system (2026-12-26)

- Added `apps/admin-web/src/lib/motion.ts` (durations, eases, distances, scales, stagger, `prefersReducedMotion()`), `src/lib/gsap.ts` (registers `useGSAP` and `ScrollTrigger`, `ignoreMobileResize`, defaults `power2.out` / 0.24s) and `src/components/motion/` (`PageTransition`, `FadeIn`, `AnimatedNumber`, `IconSwap`, `MotionRoot`, `useReveal`/`useRevealGroup`). Dependencies: `gsap@3.15.1`, `@gsap/react@2.1.2`.
- Route changes fade and rise 8px in 0.24s in `ProtectedShell` and `PublicCard`; `ProtectedShell` resets the main scroll position on pathname change. Buttons press to 0.98; hover and focus colors run 100–150ms; landing nav links draw a 1px underline; the preview-bar frame scales in.
- `Modal` now always renders a native `<dialog>`: open timeline fades the backdrop via `--backdrop-alpha` and rises the panel 8px from 0.98 scale, close runs a 0.14s exit while snapshot props keep content stable, hidden drawers close instantly, focus returns to the trigger and body scroll locks. `ConfirmDialog` shows a spinner while pending. `globals.css` and `tailwind.config.ts` lost the CSS backdrop/dialog/drawer keyframes.
- `Sidebar` slides its 3px active indicator and keeps the RT name line a constant height; `HeroSection` animates the mobile menu height and opacity with Escape and focus return; `PreviewSection` slides its tab indicator in x/y/width/height; FAQ answers and `GettingStarted` open and close by height with a rotating chevron.
- `KPIGrid` counts values over 0.5s with `formatMoney` rounding and continues the progress bar from its previous `scaleX`; `KPISkeleton` matches the final panel height. `PeriodSelector` and notices fade in. `TransactionTable` staggers rows on filter or data change, pops status badges, and reserves the payment message line so marking paid does not shift the row. `HouseholdTable` staggers rows, fades a deleted row out before the mutation and restores it on error.
- `QueryStatus` keeps the loading pill on the skeleton border and moves the refreshing pill into a fixed bottom-right portal after a 180ms delay, so background refetches no longer shift layout. `login` uses `IconSwap` for the password toggle; `ErrorBoundary`, `EmptyState`, `Alert` and `MeterEditor` notices fade in.
- Reduced motion skips every GSAP animation: dialogs, accordions, tabs, reveals, count-up and transitions apply their final state immediately, and CSS durations collapse globally. Content is visible without JavaScript.
- Verification: `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (admin-web 53 unit + 2 e2e, API 72, backup 2) pass. Chromium scripts confirm 44/44 landing and 51/51 app checks, CLS 0 on landing and ≤0.00004 on app page load, zero horizontal overflow at 1440/1024/768/390/320, reduced-motion behavior, and no console errors. `npm run test:acceptance` remains unverified because Podman is absent.

### Review fixes (2026-12-27)

#### 1. Config tests and CI

- `apps/api-server/tests/config.test.ts` resolves the dynamic import namespace as `m.env ? m : m.default`, so the CJS-transpiled module works on Node 20.20.2 (`default.env`) and Node 24 (`env`). Invalid-config cases now assert the `Invalid environment variables` header, the failing field and the specific validation message instead of only a nonzero exit.
- `.github/workflows/ci.yml` adds `npm run lint`, `npx playwright install --with-deps chromium` in `apps/admin-web`, and `npm test` before `npm run build`; Node 20 and the existing checks remain.
- CI verify pins `runs-on: ubuntu-24.04` because Playwright 1.57 does not support Chromium on `ubuntu26.04` (`ubuntu-latest`); no dependency upgrade or test weakening.
- Baseline on Node 20.20.2: 4/5 config tests failed because `m.env` was undefined. After the fix: 5/5 pass on Node 20.20.2 and Node 24.24.0.

#### 2. Re-registration vs activation race

- `handleExistingRegistration` now re-reads the user and RT inside an `accountTransaction` that acquires the SQLite writer lock before reading eligibility. A stale pending snapshot cannot overwrite `fullName`, RT `name`, or `whatsapp` after activation; an already-active account receives only the 1h reset link. `setPassword` uses the same writer-locked transaction so activation and re-registration serialize.
- Added a deterministic regression test that passes a stale pending snapshot after activation and asserts the profile is unchanged and a 1h reset link is issued. The legitimate pending re-registration and active-account flows remain covered by existing tests.
- Baseline: the new test failed with `fullName` overwritten to `Nama Lain`. After the fix: the test passes.

#### 3. Legacy mixed-case email lookup

- Added `findEmailIdentityMatches` and `findUniqueEmailIdentity` in `lib/identity.ts`: email identities are matched case-insensitively, and any match count other than one is treated as ambiguous (no account chosen).
- Login, forgot-password, registration, email-change request, link inspection and email-change completion now share that policy. Colliding accounts differing only by case are rejected with the generic 401, receive no reset mail, are not overwritten by registration, and are treated as taken by email change; no accounts are merged and no duplicate lowercase identity is created.
- `requestPasswordLink`, `requestEmailChange` and `setPassword` use the writer-locked `accountTransaction` so identity checks and token/user changes are atomic. Public responses remain unchanged (202 for register/forgot/email-change, generic 401 for login).
- Baseline: six new regression tests failed (lowercase login of legacy mixed-case account, duplicate registration, ambiguous login selection, pending collision overwrite, email-change link issued to a legacy mixed-case address, and email-change link claiming a later legacy address). After the fix: all six pass, along with the existing account and API tests.

#### 4. Overdue lifecycle

- Added `lib/overdue.ts`: period `YYYY-MM` is due through 23:59:59 WIB on the 10th of the next month; from 00:00 WIB on the 11th (UTC+7) a stored Pending bill is reported as Overdue. Paid and stored Overdue statuses are preserved; invalid periods leave the stored status unchanged.
- `billing.service.ts` (`listRecords`, `updateMeter`) and `dashboard.service.ts` (`getDashboard`) derive the effective status at read time, so API responses, the UI status filter and KPI arrears/counts agree. `demoDb.ts` mirrors the same rule for demo mode. Stored amounts, tariff snapshots, `paidAt` and payment history are not rewritten.
- Tests cover before/exactly/after the WIB boundary (including the December-to-January rollover), Paid bills staying Paid and excluded from arrears, the January 2020 fixture of 100 now producing 100 arrears, stored-row immutability, API consistency, RT isolation, the UI status filter and demo-mode parity.
- Baseline: a 2020-01 bill of 100 was returned as Pending with `totalArrears: 0`. After the fix: it is Overdue with `totalArrears: 100`.

### Public readiness and mobile payments · 2026-12-27

- Local branch feat/public-readiness-ui began at 249c852, matching main and incorporating PRs #10, #13, #14 and #15. No changes to API handlers, billing calculations, ledger or database schema.
- Landing illustrates the A-07 water payment and gates registration on the existing status endpoint. Demo uses browser storage. The story remains readable without scripts and uses separate triggers on stacked screens. Inter Latin is bundled from @fontsource-variable/inter 6.0.0 under OFL after Google Fonts returned HTTP 403.
- Transaction rows reflow on small screens. Review the house, period, type and amount before paying. Cancellation sends no request. Unconfirmed payments retain the status check flow. Updated Indonesian selectors for Playwright and the acceptance browser.
- Indexing is opt-in with an approved origin. See OPERATIONS.md for demo separation, provider headers, release checks and owner decisions.
- Compared 22 Chromium screenshots at 1440 × 900 and 390 × 844 using reduced motion, an open registration fixture and synthetic June 2026 billing records. Baseline screenshots used the same local Inter font through the Next font fixture.
- Verification on Node 24 with system Chromium passed typecheck, lint, 61 frontend tests, then 11 targeted checks including the added motion test. Two backup tests passed independently.
- Full npm test remains blocked. Native engine downloads from binaries.prisma.sh returned HTTP 403 before and after the changes. The unchanged API suite on both 249c852 and the working branch reported 5 passes and 8 failures, including suites that could not initialize SQLite. Onboarding stopped at Prisma migration setup. Generated Prisma types using the bundled WASM and --no-engine for static checks only. Podman was unavailable.
- Public Vercel registration could not be inspected through the environment proxy (CONNECT 403). No release, real email, production data access or deployment verification occurred.
- A local full workspace build with reserved example.org origins passed. The exported canonical and share image URLs, one landing sitemap entry and noindex on all nine account/admin routes were verified. A separate static demo build passed with noindex and no sitemap URLs. Chromium exercised the demo CTA, login, dashboard and logout without API traffic. The mobile payment marker starts its reveal at 75% viewport height. The initial smoke check stopped at the section heading while the marker was still at the bottom edge. Scrolling to the marker completed the animation.

### Landing public-readiness sections · 2026-12-27

- Added three compact sections between the three-step story (`#cara-kerja`) and the closing footer (`#layanan`), keeping the A-07 hero, the story, its GSAP timeline, and the visual style unchanged.
- `DashboardPreviewSection` (`#pratinjau`): one admin-style panel with the `KPIGrid` summary (Terkumpul, Total tagihan, Tunggakan, Persentase terkumpul) and five `TransactionTable`-style rows (Rumah, Warga, Jenis iuran, Jumlah, Status) plus a `Data ilustrasi` label. All figures are derived from the same five rows: total Rp265.000, collected Rp187.500, arrears Rp52.500, rate 70,8% (3 lunas dari 5 tagihan, 1 tertunggak). Below 1024px rows become compact cards; no tabs. The collection bar fills once on scroll from 0 to 70.8% and is skipped under reduced motion.
- `DataRulesSection` (`#aturan`): ruled numbered list of three claims checked against the API code: per-RT isolation (`rtId`-first services, 404 for another RT's IDs), paid-bill lock (`markPaid` idempotent, meter/amount locked after Paid, reset rejected when a Paid record exists), and per-period tariff snapshots (`ratePerUnitSnapshot`/`chargeTypeSnapshot` frozen at initialize; tariff edits affect future periods only).
- `FaqSection` (`#faq`): four questions (water calculation, flat dues, resetting a paid period, forgot password) answered concisely from the 249c852 material, using native `<details>`/`<summary>` so answers open with click, Enter, or Space without JavaScript. The forgot-password answer links to `/lupa-password/`.
- Footer stays the honest placeholder; manager identity, support contact, privacy policy, and terms remain owner prerequisites before public promotion. No push, merge, or deploy.
- Vercel: the 2b061d9 Preview deployment `dpl_5hiiU2tdGPckhFXvet9rCZcvo2nb` failed; build logs are behind Vercel auth. Code evidence: `next.config.js` requires an HTTPS `NEXT_PUBLIC_API_URL` at build time on Vercel, so the likely cause is an empty/unset variable. Validation was not weakened and no localhost fallback was restored; the owner must supply the HTTPS API URL.
- Verification: `npm test` passed (admin-web 69 unit + 2 e2e onboarding, API 85, backup 2); `npm run typecheck`, `npm run lint`, and `npm run build` with reserved `https://api.example.org` / `https://example.org` origins passed. Chromium checks passed 92/92 at 1440 and 390 with JS on/off and reduced motion/no-preference: sections present, zero horizontal overflow, consistent KPI values, FAQ click and keyboard, visible focus ring, zero console errors. Static export `out/index.html` contains all three sections and the four FAQ details. Before/after screenshots are under `~/.capy/artifacts/captain-rt-billing/renders/public-readiness/`.

### Anti-Slop pass 2 audit and refinement · 2026-12-27

- Landing: removed the hero kicker above the H1; moved the `<header>` outside `<main>` and added `aria-label="Navigasi utama"`; renamed the footer nav link from "Layanan" to "Info"; replaced raw Tailwind palette classes with the documented tokens (`brand-soft`, `brand-border`, `brand-active`, `success-soft`, `success-border`, `success`, `border`, `surface`, `canvas`, `danger-border`, `danger-hover`, `danger-active`); replaced the checkmark glyph with the app's dot-plus-text `Lunas` badge; added `font-mono` to the story step numbers; fixed the story note layout so notes never cover text at 320/390/768/1024/1440; added `aria-hidden` to the data-rule numbers.
- Tap targets: landing nav links, FAQ forgot-password link, footer summary, daftar "Masuk" link, and lupa-password bottom link now meet 44px; the mobile menu button no longer shrinks at 320px; wrapping checkbox/radio labels get `cursor: pointer` in the base layer.
- App: transaction rows now use the card layout below 1280px (`xl`) so status and actions stay visible at 1024–1279px; removed the first-load stagger on rate cards (new cards still enter); added hover/active states to button-styled links, text links, sidebar links, and disclosures; added disabled dimming to the registration retry button.
- Copy: invoices error message and "per tagihan" are Indonesian; `MeterEditor` fallback "/satuan"; `HouseholdTable` pending label "Menghapus…"; `meterSchema` message Indonesian; daftar placeholder "mis. RT 04 RW 09"; dashboard section label "Ringkasan pembayaran"; FAQ forgot-password answer links to a 44px "Buka halaman lupa password" action.
- Motion and docs: removed unused `useReveal`/`useRevealGroup` and unused motion tokens (`duration.press`, `duration.fast`, `ease.linear`, `scale.press`, `stagger.tight`); modal backdrop uses the documented power2 eases; KPI bar first fill uses the 0.5s count token; removed unused icon exports (droplet, shield, lock, layers, calendar, wallet, trending, clock, user, chevron-down); updated `DESIGN.md` motion, tokens, icons, motif, breakpoint, palette tints, and R-31 reasons to match; regenerated `apps/admin-web/public/buku-iuran.png` (1200×630) from the real landing with `Daftar RT` and the dot-plus-text badge.
- Verification: `npm test` passed (admin-web 69 unit + 2 e2e onboarding, API 85, backup 2) after `npx prisma generate`; `npm run typecheck`, `npm run lint`, and `npm run build` with reserved `https://api.example.org` / `https://example.org` origins passed (15 static pages). Real static export audit (`audit-real.mjs`) covered `/`, `/login/`, `/daftar/`, `/lupa-password/`, `/buat-password/` valid and invalid, plus sent states at 1440/1024/768/390/320: zero issues, zero console errors, all links ≥44px. Demo audit (`audit.mjs`) covered 10 pages × 5 widths: zero issues, zero console errors, first Tab focus outline 2px `#2563EB` offset 2px, no-JS landing renders all five sections and four FAQ details. Interaction verification 30/30 (nav anchors, FAQ click/Enter/Space and link, footer disclosure, payment confirm Escape and mark paid, 1024 card vs 1280 table row, checkbox label cursor/toggle, rate save, add bill type, 320 menu button, drawer/modal Escape focus return, RT rename, logout, reduced motion). Contrast pairs all pass AA. `npm run test:acceptance` remains unverified because Podman is absent. Before/after screenshots: 50 + 11 states each under `~/.capy/artifacts/captain-rt-billing/renders/antislop-pass-2/`.

### GSAP motion audit and Lenis desktop smooth scrolling · 2026-12-27

- Branch `feat/motion-lenis` from `e0c114b`. No push, merge, or deploy. Visual identity, layout, copy, features, and API are unchanged.
- Motion tokens: added `duration.pop` (0.26s), `duration.enter` (0.28s), `duration.rowExit` (0.16s), `duration.barUpdate` (0.45s), `duration.drawerExit` (0.18s), `distance.dialogExit` (6px), `distance.row` (6px), `scale.badge` (0.9), `scale.badgeOpacity` (0.5), `scale.paidPop` (1.15), `stagger.row` (0.025s), and `stagger.rowMax` (0.28s); every token is consumed.
- Motion refinements: `HeroSection` is a client component with a four-item entrance (opacity 0 to 1, y 12 to 0, 0.42s, 0.06s stagger, skipped under reduced motion) and a 1px nav underline draw on hover and focus; FAQ and footer disclosure bodies fade and rise 4px over 160ms; `Modal` kills the previous timeline, reverses from the current state when reopened mid-exit, and clears inline transforms when settled; `PreviewSection` clears inline transforms after its reveal; `KPIGrid` lets the bar shrink from a higher previous ratio over 0.45s; `AnimatedNumber` tracks the displayed value and continues from it on in-place updates instead of restarting at zero; `Sidebar` and `HouseholdTable` use `contextSafe` for GSAP work outside the effect; `ProtectedShell` registers the admin scroller and resets scroll in layout effects.
- Lenis: added `lenis@1.3.32` to `apps/admin-web`. `src/lib/smoothScroll.ts` and `components/motion/SmoothScroll.tsx` activate only when `(min-width: 1024px) and (pointer: fine) and (hover: hover) and (prefers-reduced-motion: no-preference)` matches, on the window for landing and public pages and on `main#admin-content` for the admin shell. Options: `autoRaf: false`, `lerp: 0.14`, `wheelMultiplier: 1`, `smoothWheel: true`, `syncTouch: false`, `overscroll: true`, `autoResize: true`, `anchors: false`, `stopInertiaOnNavigate: true`, `allowNestedScroll: false`, `respectReducedMotion: true`, `smoothKeyboard: false`, and a `virtualScroll` handler for `[data-lenis-horizontal]` tables. The GSAP ticker drives `lenis.raf(time * 1000)` with `lagSmoothing(0)` while active and restores `(500, 33)` on destroy; the window instance calls `ScrollTrigger.update` and refreshes ScrollTrigger on create and destroy.
- Lenis behavior: same-page anchors (`#cara-kerja`, `#layanan`) prevent the native jump, reset in-flight motion, scroll with a 0.6s quadratic-out ease, and update the hash with `history.pushState`; the admin skip link focuses `main` and scrolls it to the top immediately with or without Lenis; `hashchange` and `popstate` resync; keyboard scrolling stays native and interrupts smooth motion; dialogs, the sidebar nav, and the drawer carry `data-lenis-prevent` and `overscroll-contain`; horizontal tables scroll sideways on horizontal wheel and Shift+wheel while vertical wheel still scrolls the page; a native scroll that differs from Lenis's animated position resets the instance, which also covers Lenis's swallowed native scroll event after completion; the media query listener destroys and recreates the instance across breakpoints and reduced-motion changes without duplicates; `lenis/dist/lenis.css` is imported in the root layout and `globals.css` adds `.lenis { scroll-behavior: auto !important; }`.
- Tests: added `apps/admin-web/tests/motion-lenis.spec.ts` (16 Playwright tests) covering activation at 1440/1024 and inactivity at 390/768/touch 1180/reduced motion, admin main scroller, breakpoint resize without duplicate instances, anchors with hash and history, skip link focus and scroll reset, keyboard scrolling and interruption, nested dialog/sidebar/horizontal table, reduced-motion native scrolling and dynamic toggle, ScrollTrigger reveals with Lenis, reload restoration, hash loads, overscroll clamps, native takeover, content growth limit, KPI bar shrink, AnimatedNumber continuity, hero/nav/FAQ motion, modal reversal and reduced-motion instant open, household delete fade, and page transition plus sidebar indicator.
- Verification: `npm test` passed (admin-web 85 unit including the 16 new tests + 2 e2e onboarding, API 85, backup 2, python 2); `npm run typecheck`, `npm run lint`, and `npm run build` with `NEXT_PUBLIC_API_URL=https://api.example.org` and `NEXT_PUBLIC_SITE_URL=https://example.org` passed (15 static pages). Chromium QA 34/34 and Firefox 34/34 on the demo server; WebKit was not verified because Playwright 1.57 reports WebKit unsupported on ubuntu26.04. Width audit at 1024 and 320: zero horizontal overflow, zero console errors, Lenis active at 1024 and inactive at 320. Measurements: CLS 0 on landing and at most 0.00012 on app pages; heap growth 511 KB over three navigation cycles versus 525 KB baseline; zero frames over 25ms; anchors settle in about 630ms; skip link now resets `main.scrollTop` to 0 (baseline left it at 300); back/forward restore `#cara-kerja` at 770 and `#layanan` at 2581. Before/after screenshots (1440/1024/768/390/320 plus interaction states) are under `~/.capy/artifacts/captain-rt-billing/renders/motion-lenis/`; static pages differ only in ledger payment timestamps.
- Limitations: scrollbar dragging cannot be simulated in headless Chromium with overlay scrollbars; the pointer-down reset and native-scroll takeover listener cover it and were verified with programmatic native scrolls. 120Hz displays were not measured. `npm run test:acceptance` remains unverified because Podman is absent.

## 2026-12-27 — Polesan landing A-07

- Cabang lokal `feat/landing-ledger-polish` dari `5a0cd63`. Visual cerita diperbesar dari 128 ke 224px dengan pemicu GSAP saat visual terlihat. Catatan, meter 120–145 dan bukti lunas Rp87.500 terhubung ke baris PDAM A-07 di dashboard.
- Latar dashboard biru muda, ringkasan lima tagihan, persentase nominal terpisah dari jumlah lunas, tiga baris awal di mobile dan dua lewat kontrol native. Teks penjelasan diperbesar dan CTA akhir memakai biru pekat.
- Membandingkan tangkapan tiap bagian di Chromium 1440×900 dan 390×844 dengan reduced motion dan simulasi pendaftaran terbuka. Kontras teks minimum terukur 4,84:1. Tidak ada overflow horizontal pada 320, 390, 768, 1024, 1280 dan 1440px.
- Typecheck, lint dan build kedua workspace lulus. Tes publik mencakup keyboard, fokus, FAQ, tanpa JS dan rute CTA tanpa pendaftaran nyata.
- Sebelum promosi, pemilik perlu mengonfirmasi pengelola, kontak bantuan, privasi, ketentuan layanan dan syarat masa gratis.
- Playwright meluluskan 19 dari 20 tes terpilih setelah pengujian ulang. Tes modal admin Tambah warga gagal dua kali karena dialog sudah tertutup saat tes memeriksa animasi keluar. Kode modal tidak diubah.

### Stabilisasi tes motion-lenis

- Tes transisi halaman, modal yang dibuka ulang di tengah animasi keluar, dan fade hapus warga di `apps/admin-web/tests/motion-lenis.spec.ts` tidak lagi mengambil satu sampel setelah jeda tetap. Ketiganya memasang sampler `MutationObserver` pada atribut `style` elemen sebelum aksi: transisi halaman harus terlihat opacity < 1 dan transform non-none lalu kembali ke opacity 1 / transform none; modal membuka ulang tombol Tambah warga dari dalam halaman saat dialog masih terbuka dan opacity < 1; fade hapus warga harus terlihat sebelum baris hilang.
- Verifikasi: masing-masing tes lulus 10/10 pengulangan, seluruh `motion-lenis.spec.ts` lulus 16/16, `npm test` lulus (admin-web 87 unit + 2 e2e onboarding, API 85, backup 2), typecheck, lint, dan build (15 halaman statis) lulus. `npm run test:acceptance` belum terverifikasi karena Podman tidak tersedia.

## 2026-12-27 — Landing finishing

- `DashboardPreviewSection`: mobile bills now follow a mobile-specific order (`mobileRows`: A-07 Lunas, A-02 Belum dibayar, A-03 Tunggakan, then A-01 and B-01 Lunas in the native `details`), so the first three rows cover all three states. Desktop table order and all five rows and totals are unchanged; the summary still binds to all five rows.
- `PreviewSection`: the stacked story gets `gap-12` and the vertical arrow moves to `-bottom-7`, leaving a 20px gap before the next step title at 320, 390 and 768px; desktop arrow position is unchanged.
- `shared.tsx`: `RegistrationActions` now shows `Daftar RT` only after the API confirms `open === true`; pending, failed and no-JS states show `Masuk` as the primary action with the `Cara kerja` reveal link, closed shows the closure notice, and failure uses the honest message `Status pendaftaran belum bisa diperiksa. Coba lagi`. The status line reserves its height so the CTA row does not shift. No auth or billing logic changed.
- `tests/public.spec.ts`: added tests for the pending (held request), closed, failure/retry, and no-JS states; updated the mobile bill expectations; added 320/390/768 arrow-spacing tests; expanded the width check to 320/390/768/1024/1440.
- Verification: `npm test` passed (admin-web 96 unit + 2 e2e onboarding, API 85, backup 2, python 2); `npm run typecheck`, `npm run lint`, and `npm run build` with `NEXT_PUBLIC_API_URL=https://api.example.org` / `NEXT_PUBLIC_SITE_URL=https://example.org` passed (15 static pages). Screenshots at 1440/390 and the 320/390/768 story steps are under `~/.capy/artifacts/captain-rt-billing/renders/RTBI-38/`. Keyboard checks passed with JS on/off, including the FAQ details and the mobile bill disclosure; the six offline focus targets show a visible outline. `npm run test:acceptance` remains unverified because Podman is absent.
- Owner information still needed before public promotion: manager identity, support contact, privacy policy, terms of service, and free-trial terms. The footer keeps its honest placeholder.

## 2026-12-30: P0 audit UI

- Audit awal dijalankan pada `main` lokal yang tertinggal 14 commit. Diulang pada `origin/main` (`4d97ca0`): klaim landing, menu aktif, reduced motion, dan kontras sudah beres di sana.
- API: semua pesan yang sampai ke pengurus kini berbahasa Indonesia, termasuk pesan bawaan Zod (`middleware/validate.ts`). Pesan konfigurasi server (`config/env.ts`) tetap Inggris karena untuk operator.
- Web: `getErrorMessage` menutup pesan dengan titik, karena pemanggil menambahkan langkah berikutnya.
- `TransactionTable`: di bawah `xl`, tagihan dikelompokkan menjadi satu kartu per rumah. Desktop tetap satu tabel datar.
- Dialog konfirmasi pembayaran memuat nama kepala keluarga.
- `HouseholdTable`: tombol Ubah dan Hapus ditumpuk di bawah 360px, sehingga Hapus tidak terpotong di 320px.
- Tes baru: pesan API berbahasa Indonesia, kartu per rumah di 320px, aksi warga di 320px, garis antarrumah di desktop.
- Diketahui, sudah ada sebelumnya: `motion-lenis.spec.ts:218` tidak stabil; gagal 4 dari 6 juga pada `4d97ca0` tanpa perubahan.
- Tinjauan independen menemukan P0 tambahan: tarif `55.000` tersimpan sebagai 55. Kini titik memisahkan ribuan dan koma memisahkan desimal; bentuk ambigu seperti `55.00` ditolak (`rateSchema` di `lib/billing.ts`). Tarif yang pernah disimpan dengan titik ribuan perlu diperiksa ulang.
- Pratinjau landing tidak lagi mencampur "Belum dibayar" dan "Tunggakan" dalam satu periode, sesuai aturan backend.
- Halaman 404 berbahasa Indonesia; nginx kini menyajikan `404.html`.
- Tes `motion-lenis.spec.ts:218` dan `:468` stabil. Penyebabnya helper `openLanding`: `h1` adalah HTML statis, jadi tes menggulir sebelum hidrasi. Helper kini menunggu hidrasi; asersi dan kode produk tidak berubah.
- `scripts/audit-rates.py` mendaftar tarif dan tagihan yang mungkin terdampak bug `55.000`, hanya-baca. Prosedur ada di `OPERATIONS.md`. Belum dijalankan pada data produksi.

## 2026-12-31 — Handover frontend preview

- Worktree integrasi `/home/dnm/programme/rt-billing-redesign`, branch `feat/frontend-redesign`, dibuat dari `origin/main` pada `53a5528559581a106a021286959d3bcec46d6e6c`. Hasil di-commit lokal setelah verifikasi; tidak ada push, merge, migrasi, perubahan backend, atau deployment. PR #23 dan #25 tidak disentuh.
- Snapshot sumber ada di `/home/dnm/programme/rt-billing-snapshots/rt-billing-frontend-preview-2026-12-31`. Sumber `/home/dnm/programme/rt-billing-design/aplikasi` tidak punya metadata `.git`, jadi riwayat Git tidak tersedia. Snapshot mencakup aplikasi, `civic-ledger/data.js`, `civic-ledger/logic.js`, `sistem/dokumen.js`, `metode-uji.md` bila tersedia, serta SHA-256. Verifikasi hash lulus dan perbandingan berkas mengonfirmasi sumber asli masih sama.
- Worktree utama `/home/dnm/programme/rt-billing` tidak diubah. 18 entri lokal yang sudah ada tetap utuh:
  - Modified (12): `PROGRESS.md`, `apps/admin-web/src/app/(app)/dashboard/page.tsx`, `apps/admin-web/src/components/HouseholdTable.tsx`, `apps/admin-web/src/components/KPIGrid.tsx`, `apps/admin-web/src/components/MeterEditor.tsx`, `apps/admin-web/src/components/PeriodSelector.tsx`, `apps/admin-web/src/components/Sidebar.tsx`, `apps/admin-web/src/components/TransactionTable.tsx`, `apps/admin-web/src/components/landing/HeroSection.tsx`, `apps/admin-web/src/components/landing/PreviewSection.tsx`, `apps/admin-web/src/styles/globals.css`, `apps/admin-web/tsconfig.tsbuildinfo`.
  - Untracked (6): `.opencode/`, `.tmpchk/`, `apps/admin-web/tests/browser.ts`, `apps/admin-web/tests/viewport-overflow.spec.ts`, `docs/`, `scripts/polish-gallery.mjs`. Isi direktori untracked tersebut tidak dibuka atau disalin.
- Landing dan dashboard preview memakai React melalui `PreviewEntry` dan `PreviewRuntime`; route tetap static-export compatible dan HTML landing ikut diprerender. `demoAdapter.ts` memakai ledger yang sama dengan preview. `NEXT_PUBLIC_DEMO_MODE=true` membuka dashboard sintetis; build aktual tetap memakai shell autentikasi dan dashboard API yang tersedia. Data demo hanya tersimpan di `localStorage`; tidak ada dummy data masuk API atau SQLite. Implementasi finansial aktual tidak ditambahkan.
- Komponen landing lama yang tidak lagi dipakai dan `demoDb.ts` di branch ini dihapus supaya tidak ada dua implementasi permanen. Preact tidak dibawa; React dan Lenis yang sudah ada dipakai ulang. `htm` ditambahkan untuk mempertahankan struktur tampilan React dari preview. UI runtime tetap berada di `PreviewRuntime.jsx` dan styling preview di `preview.css` agar bentuk dan interaksi tidak berubah; integrasi route, adapter, konfigurasi dan tes menggunakan TypeScript. Isi internal `PreviewRuntime.jsx` belum tercakup oleh `tsc` karena berupa JavaScript, dan styling preview masih scoped CSS alih-alih utility Tailwind.
- Aset: dua gambar dashboard merupakan tangkapan UI RT Billing dengan data sintetis; ikon berbentuk SVG inline. Font Geist dan Geist Mono menyertakan lisensi SIL OFL 1.1 serta atribusi Vercel/basement.studio di `src/app/preview-fonts/OFL.txt`. Tidak ada aset gambar pihak ketiga lain yang dipindahkan.
- Bukti visual sebelum/sesudah ada di `docs/audit/2026-12-31-frontend-redesign/visual-before/` dan `visual-after/` (landing/dashboard, desktop/mobile). Dimensi: dashboard 1440×1061 dan 390×2395 sama; landing desktop 1440×7564 sama; landing mobile 390×9288 sebelum dan 390×9232 sesudah. Dengan ambang beda kanal >16 pada area yang tumpang tindih, piksel berbeda masing-masing 0,05%, 0,07%, 0,01%, dan 0,03%. Perbedaan yang tampak hanya tinggi landing mobile 56 px; bagian bawah screenshot lama memiliki bidang terang setelah footer yang tidak ada di hasil port.
- Verifikasi akhir: `test:unit` 3/3; Playwright utama 86/86; Playwright preview demo 6/6; typecheck lulus; lint lulus tanpa warning; build mode demo dan aktual lulus sebagai static export, masing-masing menghasilkan 15 rute. Suite mencakup ukuran 320–1440 px, navigasi, keyboard, FAQ, reduced motion, dashboard, pembayaran, meter, dan isolasi API/demo. E2E onboarding API tidak dijalankan karena `globalSetup` menjalankan `prisma migrate deploy`, yang dilarang dalam handover ini.
- URL dev demo lokal: `http://127.0.0.1:3412/`. Server ini hanya untuk pemeriksaan lokal. Pekerjaan berikutnya setelah persetujuan: penyempurnaan landing ke arah **Premium Editorial Fintech SaaS**; belum dikerjakan dalam porting.

## 2026-12-31 — Landing Page Visual Overhaul

- Dikerjakan lokal di branch `feat/frontend-redesign`. Arah: **Premium Editorial Fintech SaaS** untuk bendahara RT, ENERGY 3 / RHYTHM 4 / MOTION 2. Komposisi sekarang memakai hero editorial berwarna forest, ilustrasi gang perumahan Indonesia, tangkapan dashboard aktual berlapis, denah satu rumah per petak, cerita catatan harian, showcase alur demo, dan CTA penutup. Tidak ada statistik atau testimoni pemasaran.
- Aset orisinal dibuat dengan image generation setelah izin pemilik; WebP 1440×960 berada di `apps/admin-web/public/preview/lingkungan-rt.webp` (sekitar 458 KB). Tidak ada aset pihak ketiga baru. Logo, dashboard, dan ledger demo yang sudah ada tetap digunakan.
- Perubahan UI hanya di landing dan fixture/selector tes yang mengikuti copy baru. Dashboard tidak diubah. Semua contoh pembayaran, kuitansi, meter, laporan dan denah tetap demo; build aktual tetap mengarahkan CTA ke `/login/`. Landing tidak membuat request `/api/v1/` atau menulis localStorage saat pemeriksaan pembayaran.
- Motion dibatasi pada entrance hero, reveal saat scroll, hover produk dan transisi FAQ. Lenis hanya berjalan pada desktop dengan pointer halus dan tanpa reduced-motion; mobile dan reduced-motion tetap memakai scroll native. Static export tetap aktif.
- Screenshot landing sebelum/sesudah ada di `docs/audit/2026-12-31-frontend-redesign/landing-overhaul/{before,after}/landing-{desktop,mobile}.png` dan `landing-{desktop,mobile}-hero.png`; viewport sempit 320 px ada di `after/landing-narrow*.png`. Pada area screenshot yang tumpang tindih, 59.1% piksel desktop dan 63.7% mobile berubah di atas ambang 16/channel. Dashboard before/after juga dicapture: 1440×1061 dan 390×2395 keduanya identik, pixel difference 0.000%.
- Verifikasi: typecheck, lint, unit 3/3, preview Playwright 8/8, halaman publik mode aktual 10/10, motion/Lenis 16/16. Production build demo dan aktual masing-masing menghasilkan 15/15 static pages. Responsive 320–1440 px lulus; pengujian tambahan pada root font 200% tidak menemukan overflow. Keyboard, landmark, nama kontrol, FAQ, menu mobile, CTA, demo pembayaran, meter, filter denah, reduced-motion, dan isolasi API/demo diperiksa.
- Kontras lulus AA setelah koreksi muted dan label clay: paper/forest 11.91:1, clay/forest 6.40:1, tombol putih/biru 6.16:1, caption/paper 4.74:1, label seksi/clay 4.84:1, footer/forest-deep 7.77:1. axe-core menjalankan WCAG 2.0/2.1/2.2 A/AA di desktop dan mobile: 32 checks, 0 violations. Tidak ada perbedaan visual atau fungsi yang diketahui belum selesai.
- Peringatan build yang tersisa hanya database Browserslist lokal yang berumur enam bulan; build tetap sukses. Pemeriksaan screen reader native belum dijalankan. URL preview lokal: `http://127.0.0.1:3412/`. Tidak ada push, merge, migrasi, perubahan backend atau deployment.

### Antislop Delivery Gate

#### Hard gates

- R-02 PASS — teks landing dan tes hasil scan tanpa em dash.
- R-03 PASS — lebar 320–1440 px dan root font 200% diuji tanpa overflow.
- R-17 PASS — angka hanya muncul sebagai contoh demo yang diberi label data rekaan/sintetis.
- R-18 PASS — tidak ada testimoni pelanggan.
- R-23 PASS — ilustrasi dibuat setelah pemilik secara eksplisit mengizinkan image generation.
- R-24 PASS — anchor, CTA, tautan section, dan rute demo diperiksa pada Playwright.
- R-25 PASS — axe-core WCAG 2.0/2.1/2.2 A/AA memberi 0 violations di desktop/mobile; rasio utama tercatat di atas.
- R-26 PASS — navigasi, menu, FAQ, pembayaran, meter, filter denah, petak, dan CTA berfungsi dalam tes atau pemeriksaan interaktif.
- R-27 PASS — landing statis tidak menunggu API; validasi demo dan empty/error state produk tetap tersedia pada adapter/app.
- R-28 PASS — enam FAQ khusus alur demo, pembayaran, dan pencatatan RT.
- R-32 PASS — keyboard Tab/Enter/Escape dan indikator fokus terlihat diuji.
- R-33 PASS — perubahan ditulis langsung di source; tidak ada script patch CSS.
- R-34 PASS — tidak ada toggle tema yang tidak teruji; tema terang tetap mengikuti bahasa ledger RT Billing.
- R-35 PASS — build dijalankan dan click-through mencakup menu desktop/mobile, enam FAQ, CTA, pembayaran, meter, semua filter denah, petak demo, dashboard, dan kontrol keyboard; tidak ada page error.
- R-36 PASS — tidak ada klaim keamanan, kepatuhan, kinerja, atau pelanggan.
- R-37 PASS — Design Read dan dials diumumkan sebelum implementasi.
- R-38 PASS — copy menandai alur/angka sebagai contoh demo; tidak ada klaim produk atau tautan hantu.
- R-39 PASS — axe, landmark, nama kontrol, focus ring, alt gambar, reduced motion, dan reflow 200% diperiksa; pemeriksaan screen reader native belum dijalankan.
- R-40 PASS — gambar punya dimensi, hero memakai `fetchPriority="high"`, export menyertakan aset, dan tidak ada metrik kinerja yang diklaim.

#### Purpose gates

- R-01 PASS — tidak ada gradient/glow; bidang forest membentuk fokus hero dan CTA.
- R-04 PASS — ikon inline rumah, alur, dan status punya fungsi langsung; tidak ada paket ikon dekoratif.
- R-06 PASS — Georgia memberi suara editorial pada judul, Geist menjaga baca UI, dan Geist Mono hanya menandai nomor/ledger.
- R-07 PASS — motif petak berasal dari denah rumah RT dan mengulang konsep satu petak per rumah.
- R-08 PASS — panah hanya pada beberapa CTA/tautan untuk menunjukkan perpindahan.
- R-09 PASS — tidak ada badge kapsul pemasaran; label kecil berfungsi sebagai indeks seksi dan catatan.
- R-10 PASS — tidak ada glassmorphism.
- R-12 PASS — tidak ada shadow sesuai aturan proyek; kedalaman dibentuk dengan garis dan bidang.
- R-13 PASS — tidak ada glow.
- R-14 PASS — hero, showcase, denah, daftar pertanyaan, dan alur memiliki komposisi yang berbeda sesuai isi.
- R-19 PASS — entrance, reveal, hover, dan FAQ transition membimbing perhatian serta berhenti untuk reduced motion.
- R-22 PASS — ilustrasi menampilkan gang dan petak perumahan Indonesia yang berkaitan langsung dengan produk.

#### Liveliness

- Dials PASS — ENERGY 3 / RHYTHM 4 / MOTION 2 dinyatakan sebelum implementasi.
- Konsistensi PASS — komposisi beralih dari hero dua kolom ke showcase bertumpuk, denah sage, bidang pertanyaan, showcase alur, FAQ, dan CTA.
- Focal point PASS — judul/ilustrasi memimpin hero; dashboard dan denah menjadi fokus bagian produk.
- Whitespace PASS — jarak seksi mengikuti pergantian bab dan keterbacaan konten.
- Accent PASS — biru dibatasi untuk aksi; clay/coral menandai perhatian pada permukaan editorial.
- Motif PASS — grid denah serta suara Georgia mengulang gagasan satu petak, satu rumah.
- Design Read PASS — arah premium editorial untuk SaaS bendahara RT ditetapkan sebelum image generation.

#### Craftsmanship and quality locks

- C-1 PASS — warna, komposisi, font, ritme, dan ilustrasi punya alasan yang dicatat di bagian di atas.
- C-2 PASS — kontrol yang diuji punya aksi atau href nyata.
- C-3 PASS — tiap seksi menjawab kebutuhan pencatatan dan penelusuran demo RT.
- C-4 PASS — desktop/mobile, zoom, keyboard, reduced motion, demo/aktual, dan state validasi diuji.
- C-5 PASS — klaim pemasaran, statistik pengguna, dan testimoni tidak ditambahkan.
- R-05 PASS — struktur tidak mengikuti grid kartu generik; variasi mengikuti narasi RT.
- R-11 PASS — radius beragam antara kontrol, frame dashboard, dan bidang editorial.
- R-15 PASS — CTA spesifik seperti `Coba demo`, `Lihat dashboard`, dan `Buka rumah 5 di demo`.
- R-16 PASS — copy menjelaskan alur nyata tanpa buzzword pemasaran.
- R-20 PASS — ikon rumah, denah petak, gang ilustrasi, dan warna ledger membentuk identitas RT Billing.
- R-21 PASS — tema terang seperti kertas dan buku kas menjaga kesinambungan dengan dashboard dan konteks administrasi.
- R-29 PASS — warna inti forest/sage/clay memakai netral kertas; biru menjadi aksen aksi, warna status hanya dipakai untuk status.
- R-30 PASS — komposisi dibuat untuk RT Billing dan tidak menyalin referensi SaaS.
- R-31 PASS — alasan keputusan utama tercatat pada Purpose gates dan uraian desain di atas.

## Benchmark hero Modern Product-Led SaaS

Pemilik menolak arah editorial pada 0111a4a. Rute demo lokal `/benchmark/` memakai fondasi 1db7dd7, Geist, biru dashboard, ilustrasi SVG petak rumah dan dashboard demo langsung dalam iframe. Kontrol tampilan membuka Ringkasan, Tagihan dan Kuitansi. Data demo berbagi penyimpanan browser dengan dashboard. Landing utama tetap seperti 0111a4a hingga pemilik menyetujui arah hero.

## Modern Product-Led SaaS untuk seluruh landing

Arah hero disetujui. Hasil akhir menunggu tinjauan pemilik. Rute /benchmark/ dan / memakai halaman yang sama. Geist dan biru mengikuti dashboard. SVG rumah menghubungkan status ke dashboard, SVG kuitansi menutup alur pembayaran. Contoh di bawah dashboard menggunakan ledger di memori agar perubahan pada demo tidak menghabiskan contoh meter atau tagihan.

Build produksi aktual dan demo berhasil mengekspor 16 halaman per mode. Pemeriksaan Chrome pada ekspor demo mencakup lebar 320, 390, 768, 1024 dan 1440 px, perpindahan tampilan, menu, FAQ, meter, denah, draf, CTA rumah 5 dan reduced motion. Axe tidak melaporkan pelanggaran pada halaman induk desktop dan mobile dalam pemeriksaan otomatis. Screenshot dashboard sama dengan acuan pada kedua ukuran. Bukti di docs/audit/2026-12-31-frontend-redesign/product-led/.

## Polesan landing setelah 9b07a00

Bingkai demo menampilkan tautan ke tampilan aktif di desktop. Tab pertama menuju Lompat ke isi, dan Lewati dashboard interaktif menuju denah. Panel meter dan laporan sejajar, langkah kerja memakai ikon produk dan susunan vertikal pada ponsel, footer memisahkan tautan halaman dan demo.

Build produksi mode demo lulus (16 halaman statis). Chrome pada /benchmark/ mencakup navigasi, menu sentuh, perpindahan tampilan, draf, meter, filter denah, FAQ, keyboard, Lenis, reduced motion dan CTA. Lebar 320–1440 px tidak meluber. Screenshot di docs/audit/2026-12-31-frontend-redesign/product-led/ dan subfolder polish/. Dashboard desktop dan mobile identik dengan acuan.

Temuan terpisah pada dashboard demo saat membuka /dashboard/#/tagihan/h5 langsung. React melaporkan ketidakcocokan hidrasi karena rute hash berbeda dari HTML ringkasan statis, kemudian dialog rumah 5 terbuka. Kode dashboard tidak diubah.

## Stabilisasi frontend 2026-12-31 (RTBI-39)

Audit dan stabilisasi frontend pada branch `feat/frontend-redesign` (PR #26) tanpa mengubah backend, Prisma, SQLite, atau aturan bisnis. Identitas Modern Product-Led SaaS, struktur landing, dan dashboard tetap.

### Perbaikan utama

- Landing produksi: tautan gambar produk mendapat `aria-label` dan gambar dekoratif memakai `alt=""`, menghapus kontrol tanpa nama pada `public.spec.ts`.
- `PreviewRuntime.jsx`: handler anchor Lenis kini memakai `lenis.reset()`, `scrollTo`, `pushState`, rekonsiliasi scroll native, serta `popstate`/`hashchange`; fokus target ber-`tabindex` dipertahankan sehingga tautan lompat tetap memindahkan fokus. Hydrasi rute hash dashboard demo tidak lagi memicu ketidakcocokan (state awal kosong lalu `useIsoLayoutEffect`), command palette tidak lagi mengembalikan Promise `scrollIntoView`, dan Modal memfokuskan field pertama dengan benar.
- Aksesibilitas: `.top` menjadi `<header>`, lima tabel dibungkus region `.tabel-wrap` yang dapat digulir dan difokuskan, label landmark ganda pada dashboard dihapus, dan peringatan key React dari fragmen multi-root `htm` dibersihkan.
- Responsif dan reflow: tombol, baris, kepala halaman, alat tabel, field, dan aksi kaki dialog boleh menyusut dan membungkus; tabel mendapat wadah gulir horizontal; gambar produk mobile memesan rasio. Overflow 1024/1280 px dan reflow 200% pada 320 px hilang.
- Mode demo: `DemoRoute` mengarahkan `/households`, `/invoices`, `/ledger`, dan `/pengaturan` ke tampilan dashboard demo yang sesuai. `SmoothScroll` tidak lagi membuat Lenis ganda di `/benchmark/`.
- Validasi: login, daftar, lupa password, dan ganti email memakai pesan Indonesia yang konsisten lewat `isValidEmail` sebelum memanggil API.
- Playwright pratinjau: opsi `reducedMotion` dipindah ke `contextOptions` agar emulasi gerak berkurang benar-benar aktif.

### Tes dan verifikasi

- Tes baru: `apps/admin-web/tests/stabilization.spec.ts` (20 tes) dan `apps/admin-web/tests/preview/stabilization.spec.ts` (20 tes) mencakup axe WCAG 2.2 AA, lebar 320 sampai 1440 px, reflow 200%, tautan lompat, Lenis tunggal, validasi formulir, command palette, kuitansi, warga, iuran, tutup buku, simulasi gangguan, data kosong/besar, dan pengalihan rute demo.
- `npm run typecheck`: lulus. `npm run lint`: lulus tanpa peringatan.
- `npm test`: lulus. Unit admin-web 3/3, Playwright utama 106 lulus, onboarding e2e 2 lulus, API 86 lulus, Python 4 lulus.
- Playwright pratinjau: 28 lulus.
- Build produksi dan demo: keduanya mengekspor 16 halaman statis. First Load JS `/` 144 kB (produksi) dan 143 kB (demo); `/dashboard` 264 kB (produksi) dan 260 kB (demo); bersama 87,3 kB.
- Audit sebelum/sesudah: produksi 0 pelanggaran axe, 0 overflow, 0 reflow; demo turun dari 13 halaman dengan pelanggaran axe, 1 overflow, 4 reflow, dan 56 entri error konsol menjadi 0 semuanya. Audit ekspor statis juga 0 axe, 0 overflow, 0 reflow, dan 0 error konsol (kecuali halaman 404 dan fixture API pada harness).
- Pemeriksaan browser langsung pada ekspor statis lulus untuk menu, FAQ, anchor dan tombol kembali, pembayaran contoh, meter, denah, dialog, command palette, navigasi seluler, dan reduced motion.
- Render sebelum/sesudah: 31 dari 46 identik; 12 tampilan dashboard demo hanya berbeda karena indikator error overlay Next dev hilang; satu render landing 320 px menunjukkan tombol dashboard kini muat dalam satu baris; dua render login berbeda 5 dan 11 piksel pada anti-aliasing garis kartu.

### Batasan

- `npm run test:acceptance` belum dijalankan karena Podman tidak tersedia di perangkat ini.
- Pengujian browser hanya Chromium 1260; WebKit tidak tersedia.
- Backend belum diaudit; belum ada klaim siap produksi. Deploy Vercel tetap membutuhkan `NEXT_PUBLIC_API_URL` HTTPS.
- Preload ketiga font global dan chunk pratinjau pada dashboard produksi dicatat sebagai peluang optimasi lanjutan, belum diubah agar tidak menimbulkan regresi visual.

### Perbaikan tinjauan RTBI-40

- R-01 (P1): fokus dashboard yang tertanam di iframe tidak lagi merebut fokus halaman induk. `PreviewRuntime` hanya memfokuskan `#judul` saat halaman berdiri sendiri (`window.parent === window`); `Hero` mengingat elemen terakhir yang difokuskan di luar iframe dan mengembalikannya bila iframe mencoba memfokuskan judul, bukan memfokuskan `#atas` lalu blur. Fokus tautan lompat, `#uang`, tombol switcher, dan urutan Tab tetap di landing sampai pengunjung masuk ke iframe.
- R-02 (P2): `VoidDialog` dan `DateDialog` kini dirender sebagai dialog saudara di luar dialog lembar kuitansi. Escape hanya menutup dialog teratas dan mengembalikan fokus ke tombol pemicu di dalam lembar kuitansi; lembar dan URL kuitansi tetap terbuka.
- R-05 (P3): email pada daftar dan lupa password, email baru pada pengaturan, serta username login dipangkas sebelum dikirim ke API agar sama dengan nilai yang divalidasi.
- R-06 (P3): `/benchmark/` ditambahkan ke cakupan axe dan lebar produksi; iframe landing demo dipindai axe pada 390 px dan 1440 px.
- R-04 (dokumentasi): ringkasan selisih render dikoreksi menjadi 12 dashboard demo, 1 landing 320 px, dan 2 login.
- Verifikasi ulang: typecheck dan lint lulus; Playwright pratinjau 31 lulus; spesifikasi stabilisasi dan publik produksi 33 lulus; `npm test` lulus (unit 3, Playwright produksi 109, e2e 2, API 86, Python 4); build produksi dan demo masing-masing 16 halaman statis dengan ukuran First Load JS tidak berubah (`/` 144/143 kB, `/dashboard` 264/260 kB, bersama 87,3 kB).

## Optimasi performa frontend & pengerasan rekayasa 2027-01-01 (RTBI-41)

Optimasi frontend-only pada branch `feat/frontend-redesign` (PR #26) tanpa mengubah backend, Prisma, SQLite, aturan bisnis, identitas visual, maupun alur demo/aktual. Baseline visual tetap mengikuti keputusan pemilik pada `5a8e34a`.

### Perubahan utama

- **Chunk pratinjau dipisah dari produksi:** `DashboardPreview.tsx` (asli, demo) dan `DashboardPreviewStub.tsx` (null, produksi) dipilih lewat alias webpack `rtb-preview-dashboard`; `rtb-app-shell` memilih `DemoAppShell` atau `ProdAppShell`. `next.config.js` menambahkan akhiran mode pada `config.cache.version` agar build produksi dan demo berurutan tidak memakai cache webpack satu sama lain. Dashboard produksi tidak lagi memuat `PreviewRuntime`/`PreviewEntry`; logo `PublicCard` memakai `prefetch={false}` sehingga `/login` tidak lagi prefetch chunk landing.
- **CSS dan font per rute:** rute dikelompokkan menjadi `(preview)` (landing dan `/benchmark/`), `(auth)` (login, daftar, lupa password, buat password), dan `(app)`. `PreviewShell` memiliki `preview.css` + Geist/Geist Mono dan dipakai bersama oleh layout pratinjau dan `DemoAppShell` (satu chunk CSS bersama); `(auth)/layout.tsx` dan `ProdAppShell` hanya memuat Inter; root layout menyimpan Inter dengan `preload: false` sebagai fallback 404. Halaman auth/app memuat 1 font (100.728 → 46.928 B) dan CSS 16.741 → 7.604 B; landing produksi 2 font (100.728 → 53.800 B); demo 6 → 4 font.
- **Gambar hero responsif:** `Hero.tsx` memakai `<picture>` + `<img fetchPriority="high">` (bukan `next/image`) dan layout pratinjau produksi mengeluarkan preload `<link media>` untuk mobile/desktop. Landing mobile hanya mengunduh `dashboard-mobile.webp` (45.462 B) dan desktop hanya `dashboard-desktop.webp` (124.556 B); kode klien `next/image` hilang (~9 KB gzip).
- **Migrasi TSX:** `PreviewRuntime.jsx` (template `htm`) ditulis ulang menjadi `PreviewRuntime.tsx` ber-JSX dan bertipe, dengan `src/lib/preview/ledger.d.ts` mendeklarasikan `ledger.js`. Dependensi `htm` dihapus. First Load JS `/` 144 → 136 kB (produksi) dan 143 → 135 kB (demo); `/dashboard` 264 → 215 kB (produksi) dan 260 → 252 kB (demo); bersama tetap 87,3 kB.
- **Aset tak terpakai:** `public/preview/lingkungan-rt.webp` (458.300 B) dihapus setelah grep seluruh repo hanya menemukan penyebutan riwayat di `PROGRESS.md`; build dan permintaan HTTP mengembalikan 404.

### Hasil ukur sebelum → sesudah (transfer byte gzip, satu run lokal)

| Rute | View | Transfer | JS | CSS | Font | Req | LCP ms | TBT ms |
|---|---|---|---|---|---|---|---|---|
| prod landing | desktop | 486.184 → 431.409 (-11,3%) | 243.643 → 234.649 | 16.741 → 17.888 | 3→2 (100.728→53.800) | 21→20 | 196→104 | 0→0 |
| prod landing | mobile | 531.646 → 352.315 (-33,7%) | 243.643 → 234.649 | 16.741 → 17.888 | 3→2 (100.728→53.800) | 22→20 | 156→108 | 17→0 |
| prod login | desktop/mobile | 380.238 → 271.883 (-28,5%) | 256.988 → 213.320 | 16.741 → 7.604 | 3→1 (100.728→46.928) | 27→22 | 156→128 / 128→128 | 0→0 |
| prod daftar | desktop/mobile | 375.900 → 267.476 (-28,8%) | 254.376 → 210.696 | 16.741 → 7.604 | 3→1 | 26→21 | 268→160 / 140→136 | 0→0 |
| prod dashboard-auth | desktop/mobile | 416.211 → 311.015 (-25,3%) / 397.861 → 292.573 (-26,5%) | 291.002 → 248.651 | 16.741 → 7.604 | 3→1 | 38→35 / 30→27 | 236→252 / 212→228 | 0→0 |
| demo landing | desktop/mobile | 760.973 → 644.909 (-15,3%) | 518.880 → 494.367 | 33.482 → 35.776 | 6→4 (201.456→107.600) | 44→42 | 180→88 / 76→88 | 16→0 |
| demo dashboard | desktop/mobile | 394.387 → 333.511 (-15,4%) | 276.402 → 261.307 | 16.741 → 17.888 | 3→2 (100.728→53.800) | 24→23 | 360→364 / 344→352 | 0→0 |
| demo login | desktop/mobile | 365.859 → 258.132 (-29,4%) | 246.018 → 203.084 | 16.741 → 7.604 | 3→1 | 22→17 | 120→124 / 148→120 | 0→0 |

CSS pratinjau terpecah menjadi dua berkas (+847 B gzip overhead, konten mentah +25 B) dan font demo turun setengah; transfer total tetap turun karena JS dan font lebih kecil. Semua CLS 0.

### Lighthouse (median 3 run, 24 run)

| Halaman | Preset | Perf | LCP ms | TBT ms | SI ms | Byte | Mainthread ms |
|---|---|---|---|---|---|---|---|
| prod landing | desktop | 1 → 1 | 244 → 242 | 0 → 0 | 368 → 372 | 495.701 → 441.127 (-11,0%) | 250 → 231 |
| prod landing | mobile | 1 → 1 | 901 → 902 | 11 → 30 | 1455 → 1108 (-23,8%) | 541.040 → 362.032 (-33,1%) | 984 → 1010 |
| prod login | desktop | 1 → 1 | 654 → 554 (-15,3%) | 0 → 0 | 360 → 287 (-20,3%) | 381.748 → 273.748 (-28,3%) | 189 → 191 |
| prod login | mobile | 0,91 → 0,97 | 3451 → 2670 (-22,6%) | 7 → 3 | 1526 → 1212 (-20,6%) | 381.748 → 273.748 (-28,3%) | 727 → 689 |
| demo landing | desktop | 1 → 1 | 241 → 242 | 0 → 0 | 456 → 427 | 411.024 → 350.167 (-14,8%) | 390 → 384 |
| demo landing | mobile | 1 → 1 | 901 → 925 | 31 → 68 | 1589 → 1433 (-9,8%) | 411.024 → 350.167 (-14,8%) | 1517 → 1530 |
| demo dashboard | desktop | 1 → 1 | 699 → 634 (-9,3%) | 0 → 0 | 344 → 334 | 399.998 → 339.221 (-15,2%) | 199 → 195 |
| demo dashboard | mobile | 0,91 → 0,93 | 3521 → 3175 (-9,8%) | 3 → 4 | 1604 → 1144 (-28,7%) | 399.998 → 339.221 (-15,2%) | 774 → 841 |

Aksesibilitas dan best-practices 1,0 pada semua 24 run; LCP/TBT single-run `measure.mjs` bervariasi (mis. TBT benchmark 0→18 ms) sehingga median Lighthouse dipakai sebagai acuan. Semua 24 run CLS 0.

### Pengerasan dan verifikasi

- Typecheck dan lint lulus tanpa peringatan.
- Unit admin-web 3/3; API 86/86 setelah `npx prisma generate` (install script Prisma tidak dijalankan `npm ci`); Python 4/4; onboarding e2e 2/2; Playwright produksi 109/109 (Chromium, final); Playwright pratinjau 31/31 (Chromium, final).
- Firefox 1589: 31/31 tes pratinjau pada ekspor statis demo dan 33/33 tes `stabilization.spec.ts` + `public.spec.ts` pada ekspor statis produksi. WebKit tidak tersedia di perangkat; tidak ada screen reader native.
- Audit ekspor statis: produksi 12 halaman × 7 lebar (320–1440) + reflow 200% dan axe 390/1440 → 0 pelanggaran axe, 0 overflow, 0 reflow; demo 17 halaman (termasuk iframe landing, seluruh tampilan dashboard, detail, dan halaman auth) → 0 axe, 0 overflow, 0 reflow, 0 permintaan `/api/v1`, 0 error konsol (kecuali halaman 404 yang memang 404). Harness audit produksi mencatat abort prefetch RSC saat navigasi cepat antarviewport; uji muat tunggal dan klik sidebar pada ekspor statis menunjukkan 0 error konsol dan prefetch `index.txt` berhasil.
- Render: 39/46 identik dengan `renders/RTBI-41/before`; 7 sisanya berbeda 2–24 piksel dengan delta kanal maksimum 1 (anti-aliasing subpiksel). Dibanding `renders/RTBI-39/after`: 38/46 identik, 6 perbedaan rollover tanggal periode (2027-01 vs 2026-12), 2 perbedaan anti-aliasing delta 1.
- Pemeriksaan browser langsung: prefetch RSC dan navigasi sidebar produksi, landing/benchmark, iframe demo, dialog, command palette, dan pemisahan demo/aktual tetap sesuai.

### Batasan

- `npm run test:acceptance` belum dijalankan karena Podman tidak tersedia.
- Pengujian lintas browser hanya Chromium 1260 dan Firefox 1589; WebKit tidak terpasang dan pengujian screen reader native tidak dilakukan.
- Deploy Vercel tetap membutuhkan origin HTTPS `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_SITE_URL`; tidak ada deploy, migrasi, atau merge pada pekerjaan ini.

### Tindak lanjut tinjauan (RTBI-42)

- **RTBI-42-01 (P2, diperbaiki):** `src/app/not-found.tsx` memakai `prefetch={false}` pada tautan `href="/"`. Pemeriksaan `href="/"` di halaman aktual menunjukkan `PublicCard` sudah `prefetch={false}` dan tidak ada `<Link href="/">` lain di luar runtime pratinjau demo. Build produksi menyertakan `"prefetch":false` pada payload 404; muat `/tidak-ada/` di ekspor statis: 18 → 15 permintaan, subresource 290.425 → 253.862 B (-36.563 B), JS 234.231 → 199.587 B, tanpa permintaan chunk pratinjau `(preview)/page`, `374-…` (34.233 B), atau `/index.txt?_rsc`. Tautan tetap menavigasi ke `/` dan landing tampil. Ringkasan bundle per rute tidak berubah untuk 13 rute pada kedua mode; build produksi dan demo tetap mengekspor 15 rute di keluaran Next (13 berkas HTML).
- **RTBI-42-02 (P3, dicatat):** render `app-login-*.png` pada set RTBI-41 memakai fixture token sehingga mengalihkan ke dashboard; baseline RTBI-39 juga sama. Tidak ada perubahan produk; tangkapan auth tanpa token oleh peninjau 8/8 identik. Baseline render berikutnya harus menangkap halaman auth tanpa fixture auth.
- **RTBI-42-03 (P3, batasan diketahui):** belum ada tes otomatis untuk pemisahan build-mode (produksi `/dashboard` tanpa runtime pratinjau, `/login` tanpa prefetch landing); bukti berasal dari build, laporan bundle, dan pengukuran jaringan. Harness baru tidak dibuat pada tahap ini.
- **Verifikasi ulang:** typecheck dan lint lulus; build produksi dan demo lulus; `playwright test tests/stabilization.spec.ts tests/public.spec.ts` 33/33 lulus (Chromium 1260, 1,9m).

## 2027-01-01 — Pembekuan frontend & serah terima final (RTBI-43)

- Pemilik menyetujui hasil frontend pada commit `f791fb07e6fa04bae34493df3415df2ff444a141` (`f791fb0`) di branch `feat/frontend-redesign` (PR #26, draft, base `main` `53a5528`) dan menyatakan pengembangan frontend selesai untuk cakupan saat ini (frontend freeze). Baseline visual resmi adalah `f791fb0` dan bukti tangkapan di `docs/audit/2026-12-31-frontend-redesign/`. Tidak ada redesign, fitur baru, atau optimasi lanjutan tanpa persetujuan pemilik.
- Dokumentasi serah terima (docs-only; tidak ada perubahan kode, konfigurasi, atau tes):
  - `docs/serah-terima-frontend.md` (baru): status akhir dan pembekuan, rantai commit dan PR terkait, arsitektur serta pemisahan mode demo/aktual, design system dan baseline visual, hasil pengujian dan performa, utang teknis, keterbatasan pengujian, dependensi API dan aturan bisnis, fitur khusus demo, risiko integrasi backend, instruksi menjalankan/membangun/menguji, aturan perlindungan frontend, dan titik awal sesi backend.
  - `AGENTS.md`: bagian "Frontend baseline & freeze (f791fb0)".
  - `technical_overview.md`: paragraf "Frontend status & freeze" yang menunjuk dokumen serah terima.
  - `PROGRESS.md`: bagian ini dan baris timeline.
- Pemeriksaan sinkronisasi GitHub: semua branch dan PR yang disetujui sudah ada di GitHub; branch eksperimen lokal `afk/2026-12-25*` tetap lokal; ref lokal yang tertinggal (`main`, `feat/multi-rt-registration`) sudah termuat di origin; ref lokal di fedora tertinggal tetapi termuat; tidak ada pekerjaan yang disetujui yang belum di-push. Head `origin/feat/frontend-redesign` sama dengan PR #26 (`f791fb0`). CI `verify` lulus di `f791fb0`; `Vercel` tetap gagal sampai pemilik mengisi `NEXT_PUBLIC_API_URL` HTTPS dan `NEXT_PUBLIC_SITE_URL`.
- Langkah berikutnya untuk sesi backend: baca PR #27 (`docs/backend-handoff`) dan PR #23/#25, jalankan suite regresi frontend sebelum dan sesudah perubahan kontrak API, lalu ikuti aturan perlindungan frontend di `docs/serah-terima-frontend.md` bagian 12.

## 2027-01-01 — Remediasi backend R1A

- Pemetaan error: body permintaan tidak valid dan database tidak tersedia kini dijawab dengan amplop aman 400/413/415/503; setiap respons membawa `X-Request-Id`.
- Serialisasi SQLite: Prisma memakai satu koneksi untuk URL `file:`; pembayaran bersamaan (16 dan 64 permintaan) selesai cepat dengan total sesuai.
- Otorisasi tulis: seluruh route tulis mewajibkan peran admin; ubah email mandiri dan route auth tetap tersedia; tes struktur memastikan tidak ada route tulis tanpa penjaga.
- Pendaftaran tertunda: mendaftar ulang akun yang belum aktif mempertahankan data pengurus dan RT tersimpan, hanya memutar tautan.
- Batas input: field warga dan catatan meter dibatasi panjangnya; nama kosong-spasi dan karakter kontrol ditolak; baris lama tetap terbaca.
- Validasi konfigurasi: pencarian `.env` root diperbaiki, `JWT_EXPIRES_IN` divalidasi saat mulai, dan produksi menolak placeholder `JWT_SECRET` dari `.env.example`.
- Redaksi log: morgan 1.12.1 meng-escape header log akses; log kegagalan mail tidak memuat penerima, subjek, token, atau pesan error mentah.
- Patch dependensi: body-parser 1.20.9 dan morgan 1.12.1, lockfile diperbarui.
- Verifikasi: API 111/111 lulus; typecheck, lint, dan build API serta typecheck dan lint root lulus. Frontend tidak berubah.

## 2027-01-02 — Remediasi backend R1

- SQLite: mode jurnal WAL diaktifkan dan diverifikasi saat startup (gagal sebelum listen bila bukan `wal`) bersama `connection_limit=1`; prosedur backup/restore WAL dicatat di `OPERATIONS.md`.
- Otorisasi dan isolasi: matriks otorisasi lengkap di `docs/remediation/authorization-matrix.md`; tes inventaris route mencocokkan kebijakan terdokumentasi dan seluruh route tulis berpenjaga admin; tes isolasi lintas-RT mencakup semua endpoint sumber daya dengan 404 yang sama untuk ID RT lain maupun ID tidak ada.
- Error dan log: pemetaan 400/409/413/415/503/500 diuji untuk konflik dan kontensi database; log error tidak memuat pesan mentah, parameter, atau PII; log akses membawa `requestId`; inventaris di `docs/remediation/logging-audit.md`.
- Konfigurasi produksi: `JWT_SECRET` minimal 32 karakter bukan placeholder, `WEB_URL` https eksplisit, `CORS_ORIGIN` eksplisit tanpa wildcard, `TRUST_PROXY` eksplisit 0–10; mode tanpa-email eksplisit dengan peringatan startup dan jawaban 503 pada lupa password/ganti email sebelum token dibuat; `docker-compose.yml`, `.env.example`, dan `scripts/acceptance.mjs` disesuaikan.
- Penyalahgunaan akun dan email: throttle email per penerima 3/jam, pra-validasi token sebelum bcrypt di set-password, dan limiter login per akun 20/15 menit di samping limiter per IP; tradeoff dicatat di `docs/remediation/security-hardening-notes.md`.
- Validasi input: periode dibatasi 2000–2100 di seluruh endpoint, batas panjang token/id/username/password, dan `overdueCutoff` aman untuk tahun di bawah 100.
- Dependensi: `npm audit` 26 → 17 temuan (produksi 11 → 7); pembaruan terisolasi untuk tooling ESLint API, express/qs/proxy-addr, semver, dan nodemailer 11.4.1; rincian di `docs/remediation/dependency-audit.md`.
- Verifikasi: API 142/142 lulus; typecheck, lint, dan build API serta typecheck dan lint root lulus; tes Python 4/4 lulus. Frontend dan skema Prisma tidak berubah.

### Perbaikan temuan review gate R1

- `scripts/acceptance.mjs` memakai `WEB_URL=https://acceptance.invalid` (hanya muncul di tautan email; acceptance tidak mengirim email) dan contoh Compose lokal di `OPERATIONS.md` memakai origin https non-loopback. Validasi produksi menormalkan titik di akhir hostname dan menolak loopback `127.0.0.0/8`, `localhost.`, serta alamat unspecified `0.0.0.0`/`[::]` untuk `WEB_URL`.
- Prosedur pemulihan manual tanpa SMTP di `OPERATIONS.md`: operator membuat satu baris `PasswordToken` sekali pakai langsung (sha256 dari token acak 32 byte, berlaku 1 jam) dan memberikan tautan `<WEB_URL>/buat-password/#token=...`; `password-link`/`set-password` tetap bekerja tanpa SMTP, sedangkan `forgot-password`/`account/email` tetap 503. Instruksi Ganti email dikualifikasi hanya saat SMTP aktif.
- Throttle email dibatasi 10.000 penerima (prune entri kedaluwarsa lalu eviksi penerima paling lama tidak dicoba); kunci limiter login per akun menjadi sha256 dari username ternormalisasi maksimal 254 karakter. Tradeoff pembakaran kuota penerima oleh penyerang distributed-IP dan batas memori single-process dicatat di `docs/remediation/security-hardening-notes.md`.
- Pemetaan kontensi `P2010` SQLite mencakup kode hasil BUSY/LOCKED utama 5/6 beserta varian extended (261, 262, 517, 518, 773); tes child-process memastikan startup gagal (database rusak, tidak dapat dibuka, read-only) keluar dengan kode 1 tanpa membocorkan path database atau secret. Lampiran audit dependensi lengkap (99 advisory, 17 paket) ditambahkan di `docs/remediation/dependency-audit.md`.
- Pratinjau email konsol non-produksi kembali dicetak pada `development` dan `test` (sebelumnya hanya `development`) agar fixture e2e onboarding lokal yang menjalankan API dengan `NODE_ENV=test` dapat membaca tautan; produksi tanpa SMTP tetap menolak dengan `MAIL_DISABLED` dan tidak mencetak isi email. Dokumentasi logging, operasi, dan hardening disesuaikan.
- Verifikasi: API 154/154 lulus; typecheck, lint, dan build API serta typecheck dan lint root lulus; tes Python 4/4 lulus; e2e onboarding admin-web 2/2 lulus (Chromium terpasang via `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`); startup produksi `dist/index.js` dengan env acceptance (WEB_URL https non-loopback, CORS loopback http, TRUST_PROXY 0, tanpa SMTP) melayani `/health` 200 dengan satu peringatan no-mail. Frontend dan skema Prisma tidak berubah.

## 2027-01-02 — Revisi dokumen PR #25 (R0)

- Dokumen PR #25 direvisi mengikuti keputusan final pemilik 2 Januari 2027 (D-01..D-26). Dokumen kanonik: `docs/decisions/backend-remediation-final.md` dan tracker `docs/decisions/backend-remediation-tracker.md` (branch `docs/backend-remediation-r0`, draft PR; belum di-merge).
- `docs/hak-akses.md`: matriks izin final D-03 (Admin/Bendahara/Ketua RT), ketentuan tambahan, aturan Tutup Buku dua akun, aturan keamanan multi-peran, dan jawaban atas delapan pertanyaan sebelumnya (Tutup Buku disetujui dua akun; pemberi peran Admin dan Ketua RT tanpa self-grant dengan pengaman Admin terakhir; void sendiri beralasan dan beraudit; satu RT per akun pada MVP dengan multi-peran; data Ketua RT tanpa telepon; tarif oleh Admin/Bendahara dengan riwayat; Admin lama tetap Admin).
- `docs/rancangan-kuitansi.md`: klaim persetujuan 30 Desember 2026 diganti persetujuan 2 Januari 2027 (D-01); keputusan 1–10 diselaraskan dengan D-01/D-02/D-07/D-14/D-15; butir terbuka (peran Tutup Buku, salah tutup buku) diselesaikan; status rencana R2–R4, belum diimplementasikan.
- `docs/visi-saldo-kas.md`: ditunda jangka panjang sesuai D-01.10 dan D-16.
- Tidak ada perubahan kode, skema, migrasi, atau frontend. PR #25 tetap draft.

## Handover backend dan freeze frontend · 2026-12-31 (dikoreksi 2 Januari 2027)

Catatan ini menjadi titik masuk sesi berikutnya. Sesi handover ini hanya menyinkronkan branch dan dokumentasi; tidak mengubah kode backend, menjalankan migrasi, atau melakukan deployment.

> **Koreksi 2 Januari 2027.** Bagian ini diperbarui mengikuti keputusan final pemilik D-01..D-26 tanggal 2 Januari 2027 (WIB). Dokumen kanonik: `docs/decisions/backend-remediation-final.md`; tracker 62 temuan audit: `docs/decisions/backend-remediation-tracker.md` (branch `docs/backend-remediation-r0`, draft PR; belum di-merge). Klaim usang dari versi 31 Desember 2026 ditandai di bawah dan tidak berlaku lagi.

### Status repository

- Provider aktif tetap SQLite melalui Prisma 5. PostgreSQL/Coolify masih arah masa depan, bukan konfigurasi aktif.
- `origin/main` berada di `53a5528` (PR #24). Branch `main` lokal tertinggal dan memiliki perubahan frontend lokal; jangan menyamakan atau menimpa worktree itu tanpa audit terpisah.
- Visual frontend dibekukan pada `feat/frontend-redesign`: baseline aplikasi `f791fb0`, head branch `8206dcb` (satu commit dokumen di atas baseline), draft PR #26. Commit `cb9f8c6` yang disebut versi sebelumnya adalah commit lama sebelum stabilisasi dan optimasi performa, bukan acuan freeze. Jangan mengubah desain atau dashboard selama sesi backend (D-18).
- `feat/p0-ui-indonesia` berada di `e4f896a` dan sudah tersedia di GitHub. Perubahan P0 menjadi bagian dari jalur kerja PR #23.
- `feat/p1-officer-workflow` berada di `997ca4c`; PR #23 masih terbuka sebagai draft. Keputusan D-04: revisi dan pisahkan PR #23 menjadi backend dan fondasi data, integrasi API nonvisual, serta fitur visual baru yang memerlukan persetujuan terpisah; jangan merge PR #23 dalam bentuk saat ini.
- `docs/payment-rules` (PR #25) direvisi 2 Januari 2027 dengan commit `6853b0f` di atas `a55038b`; tetap draft dan hanya berisi rancangan aturan yang sudah diselaraskan dengan keputusan final 2 Januari 2027. Status implementasi: rencana, belum diimplementasikan.
- `docs/backend-remediation-r0` memuat dokumen kanonik keputusan final dan tracker remediasi 62 temuan; draft PR, belum di-merge.
- `docs/receipts-design` (`1f3d723`) sudah digabung melalui PR #24.

### Pekerjaan dan verifikasi backend

- PR #23 menggabungkan alur kerja pengurus P1, pembatalan pembayaran yang tercatat, pemeriksaan perubahan dari layar basi, serta perbaikan alur meter dan daftar tagihan. Rincian implementasi ada di PR; ringkasan ini tidak menggantikan review kode.
- Deskripsi PR #23 mencatat `npm test`, typecheck, dan lint lulus. Acceptance Podman tercatat lulus pada `d893b3e`; perubahan kecil setelah revisi itu belum diuji ulang dengan acceptance penuh.
- PR #23 belum siap rilis. Deskripsi PR mencatat pengujian perangkat fisik, Safari, Firefox, dan pembaca layar belum dilakukan.
- Tidak ada migrasi atau deployment yang dijalankan dalam sesi ini. PR #23 tetap draft dan tidak boleh dirilis sebelum persetujuan migrasi serta pemeriksaan tarif historis selesai.
- Branch lokal `remediasi/r1a` @ `910ac05` (belum di-push, belum di-merge) memuat sebagian remediasi R1: NEW-01, T1, T2, T7, NEW-17, NEW-18, NEW-20, N4, NEW-36, serta NEW-16, NEW-24, dan NEW-25 sebagian. R1 belum selesai dan belum diverifikasi pada sesi R0–R1 ini.

### Aturan bisnis yang tercatat

- PR #23 mempertahankan catatan pembayaran dan mengharuskan tindakan pembayaran menggunakan nominal yang masih dilihat pengurus. Kontrak `expectedAmount` memerlukan port hook frontend beku tanpa perubahan visual (persetujuan pemilik; D-18, D-22).
- Aturan final PR #25 disetujui pemilik pada 2 Januari 2027 (D-01), menggantikan klaim 30 Desember 2026: nomor kuitansi berurutan berkelanjutan per RT; satu kuitansi untuk beberapa tagihan dan tunggakan lintas periode; alokasi jelas per tagihan; pembatalan append-only tanpa memakai ulang nomor; koreksi periode tertutup dicatat pada periode terbuka tanpa mengubah laporan historis (D-02); tanggal terima terpisah dari waktu pencatatan; cicilan diperbolehkan; Tutup Buku manual dengan persetujuan dua akun Admin–Ketua RT (D-03, D-14); tagihan Rp0 bukan Lunas dan tidak menghasilkan pembayaran/kuitansi (D-07); saldo kas dan pengeluaran ditunda jangka panjang (D-16).
- Matriks akses final tiga peran (Admin, Bendahara, Ketua RT) dan aturan keamanan multi-peran ada di D-03 dan D-21; satu akun satu RT pada MVP, multi-peran dalam RT yang sama diperbolehkan.
- Pertanyaan yang sebelumnya terbuka (peran Tutup Buku, perlakuan tagihan Rp0, dan delapan pertanyaan akses) telah diputuskan pada 2 Januari 2027 (D-01, D-03, D-07, D-14, D-21). Catatan "dua pertanyaan PR #25 masih terbuka" pada versi 31 Desember 2026 sudah usang.
- Semua aturan di atas masih rencana (R2–R4) dan belum diimplementasikan; jangan menyebutnya sebagai fitur yang tersedia.

### Penghalang rilis dan prioritas berikutnya

1. Keputusan pemilik sudah tercatat (D-01..D-26); PR #23 direvisi dan dipisah sesuai D-04, tidak di-merge apa adanya. Migrasi tetap membutuhkan persetujuan pemilik dan prosedur rollback/restore.
2. Selesaikan pemeriksaan tarif historis dengan prosedur baca-saja yang sudah didokumentasikan. Pemeriksaan itu belum dijalankan pada data produksi.
3. Keputusan bisnis PR #25 sudah ditutup 2 Januari 2027 dan dokumen PR #25 sudah direvisi; tidak ada lagi pertanyaan terbuka PR #25.
4. Jalankan ulang acceptance pada head PR final dan lengkapi pemeriksaan perangkat/browser serta aksesibilitas sebelum keputusan rilis.
5. Lanjutkan R1 (blocker rilis tanpa migrasi) dan selesaikan R0–R1 sesuai batas otorisasi; status per temuan ada di tracker.

Laporan audit dan bukti verifikasi disimpan privat di luar repository dan tidak dipublikasikan ke repo; rincian eksploitasi/PoC tidak dimasukkan ke dokumen repo. Ringkasan netral dan status per temuan ada di `docs/decisions/backend-remediation-tracker.md`, dengan dasar keputusan di `docs/decisions/backend-remediation-final.md` (branch `docs/backend-remediation-r0`, draft PR).

### Klaim versi 31 Desember 2026 yang digantikan (2 Januari 2027)

- Freeze frontend `cb9f8c6` → digantikan baseline `f791fb0` dan head handover `8206dcb` (PR #26 draft).
- "PR #25 masih berisi rancangan dan dua pertanyaan masih terbuka" → PR #25 direvisi 2 Januari 2027 (`6853b0f`); semua pertanyaan telah diputuskan (D-01, D-03, D-07, D-14, D-21).
- "Jangan menetapkan aturan baru sebelum pemilik produk memutuskan" → keputusan final sudah ditetapkan 2 Januari 2027 (D-01..D-26).
- Path lokal laporan audit di mesin pengembang dihapus dari dokumen repo; diganti rujukan ke dokumen kanonik dan tracker di repo.

## 2027-01-02 — R0 dokumentasi keputusan final dan tracker remediasi

- Register keputusan final `docs/decisions/backend-remediation-final.md` mencatat D-01..D-26 yang disetujui pemilik 2 Januari 2027 (WIB), termasuk sepuluh aturan bisnis PR #25, matriks akses tiga peran, aturan Tutup Buku dua akun, aturan keamanan multi-peran, daftar dokumen yang digantikan, roadmap R0–R5, serta batas otorisasi R0–R1. Status R2–R5 direncanakan dan belum diimplementasikan; R1 berjalan di branch remediasi dan belum di-merge.
- Tracker `docs/decisions/backend-remediation-tracker.md` memetakan seluruh 62 temuan audit (F0, T1–T7, N1–N4, R1, R2, NEW-01..NEW-49 tanpa NEW-34) dengan keputusan terkait, fase, dependency, acceptance criteria, status, dan bukti verifikasi. Item R1A di branch lokal `remediasi/r1a` @ `910ac05` berstatus IN PROGRESS (belum di-merge/diverifikasi sesi ini); F0 OPEN (R2); R2–R5 DEFERRED; NEW-14/NEW-47 BLOCKED tanpa salinan data produksi berizin.
- PR #25 direvisi 2 Januari 2027 (commit `6853b0f` di atas `a55038b`): `docs/hak-akses.md` memakai matriks D-03 dan menjawab delapan pertanyaan; `docs/rancangan-kuitansi.md` memakai persetujuan 2 Januari 2027 (D-01) dan menyelaraskan keputusan 1–10 dengan D-01/D-02/D-07/D-14/D-15; `docs/visi-saldo-kas.md` ditunda jangka panjang (D-01.10/D-16). PR #25 tetap draft.
- PR #27 dikoreksi (commit `248c700` di atas `f7823f6`): freeze frontend `f791fb0`/`8206dcb`, status PR #25 dan keputusan 2 Januari 2027, path lokal dihapus, rujukan ke dokumen kanonik dan tracker. PR #27 tetap draft.
- Tidak ada perubahan kode backend, skema, migrasi, atau frontend pada R0. R1 belum dimulai pada sesi ini; batas otorisasi R0–R1 tercatat di dokumen kanonik.

### Tindak lanjut gate R0 (2 Januari 2027)

- Penomoran R1 diselaraskan dengan brief pemilik 2 Januari 2027 (R1.1–R1.9) pada `docs/decisions/backend-remediation-final.md` dan tracker; penomoran R1A lama dihapus. Item kontrak pembayaran/versi keadaan (T5, R1, R2, NEW-13, NEW-45) dan Rp0 (T6) berada di R2; NEW-33, NEW-26, NEW-48 berstatus OPEN di R1.
- Status D-05 (benchmark R1.2 selesai, bukti RTBI-56; keputusan teknis `connection_limit=1` + WAL; implementasi di `remediasi/r1` berjalan), D-25 (batas tahun R1.8 berjalan), D-26 (sebagian di `remediasi/r1a`, sisa di R1.5 `remediasi/r1`), D-08 dan D-19 diselaraskan menjadi "Disetujui (keputusan)" sampai implementasi R1 terverifikasi; ringkasan status 26 keputusan: 9 Disetujui / 16 Direncanakan / 1 Selesai menunggu verifikasi / 0 Terverifikasi.
- Deskripsi PR #25 dan PR #27 diperbarui (metadata saja; tidak ada perubahan branch); semua PR tetap draft. Tidak ada perubahan kode, skema, migrasi, atau frontend.

## 2027-01-02 — R1 selesai dan terverifikasi

- Branch `remediasi/r1` @ `1468caed3a389e89ac4ea274a38c9e30c4957308` (47 commit di atas `origin/main` `53a5528`: 14 R1A + 26 R1 + 6 gate fix + 1 e2e mail-preview fix; linear, 0 merge; draft PR #29). `apps/admin-web/**` dan `apps/api-server/prisma/**` byte-identical dengan `53a5528` (tanpa perubahan skema, migrasi, atau frontend).
- R1.1–R1.9 selesai: body-parser 1.20.9 (NEW-01); SQLite `connection_limit=1` + `PRAGMA journal_mode=WAL` (T1/D-05; benchmark RTBI-56; backup via `scripts/sqlite-backup.py`, restore volume baru); otorisasi deny-by-default + isolasi tenant + inventaris endpoint (T2); pemetaan galat standar 400/409/413/415/503/500 (T7, NEW-36); validasi konfigurasi produksi + mode tanpa-email eksplisit (NEW-16, NEW-49, NEW-20); perlindungan penyalahgunaan registrasi/akun + email (N4, NEW-48, NEW-26); audit & redaksi log (NEW-17); batas tahun periode 2000–2100 dan batas input (NEW-18, NEW-33); pemeliharaan dependensi (NEW-19, NEW-25: audit 26→17 total / 11→7 prod).
- Verifikasi: API 154/154 lulus, e2e onboarding 2/2, API typecheck/lint/build dan root typecheck/lint lulus, Python 4/4; Reviewer independen RTBI-60 dan Verifier independen RTBI-61 PASS (laporan privat). CI PR #29: `verify` lulus; `Vercel` gagal karena konfigurasi proyek lingkungan yang sudah diketahui (origin HTTPS belum diisi), bukan cacat kode.
- Tracker `docs/decisions/backend-remediation-tracker.md` diperbarui: 18 temuan FIXED (terverifikasi) (16 temuan R1 + NEW-43/NEW-44 dokumen R0), NEW-24 IN PROGRESS, F0 OPEN (R2), 40 DEFERRED, 2 BLOCKED. Register `docs/decisions/backend-remediation-final.md`: D-05, D-08, D-17, D-19, D-25, D-26 berstatus Terverifikasi; D-04, D-16, D-18, D-20 Disetujui (keputusan); 16 Direncanakan; 0 Selesai menunggu verifikasi.
- `npm run test:acceptance` tetap BLOCKED (Podman tidak ada); SMTP nyata, WebKit, dan data produksi NOT TESTED. Produksi tetap NO-GO; F0 (P0) terbuka untuk R2; R2–R5 belum diimplementasikan. Berikutnya: R2 (Financial & Data Foundation).

## 2027-01-02 — R1.5 integrasi & konsolidasi baseline (RTBI-65)

- Integrasi lokal lima PR sumber ke branch `integration/r1.5-baseline` (dari `origin/main` `53a5528`) dengan `git merge --no-ff`: PR #29 `remediasi/r1` @ `1468caed` → `56bc7929`; PR #26 `feat/frontend-redesign` @ `8206dcb` → `5eaea190`; PR #25 `docs/payment-rules` @ `6853b0f` → `25591d2a`; PR #27 `docs/backend-handoff` @ `248c700` → `831611ea`; PR #28 `docs/backend-remediation-r0` @ `aa72f22` → `109e68ac`. Pada Wave B tidak ada push, PR baru, merge ke main, atau deploy.
- Konflik: hanya `PROGRESS.md` (4 merge, 6 hunk: append ekor pada #26/#25/#27/#28 dan tabel timeline pada #25/#28), diselesaikan sebagai gabungan kronologis; 0 baris nonblank tambahan dari branch sumber yang hilang; 0 penanda konflik. `AGENTS.md` dan `technical_overview.md` auto-merge (konten #26 dan #28 terverifikasi).
- Domain byte-identity: `apps/admin-web` = `8206dcb` (tree `917c21d7234e26c9fd8f016b7bbf1ec4e82fbd2b`); backend/konfigurasi/lockfile/OPERATIONS.md/scripts = `1468caed`; `apps/api-server/prisma` = `53a5528`; dokumen pembayaran = `6853b0f`; tracker dan register keputusan = `aa72f22` + penambahan T-01..T-06/status integrasi; `docs/serah-terima-frontend.md` tidak diubah (S-01 dicatat di integration record).
- Dokumen: `docs/decisions/backend-remediation-final.md` menambahkan T-01..T-06 (32 keputusan: 5 Disetujui, 17 Direncanakan, 1 Selesai menunggu verifikasi, 9 Terverifikasi), roadmap R1.5, rincian R1.5, batas otorisasi R1.5; `docs/decisions/r1.5-integration-record.md` dibuat; `docs/decisions/backend-remediation-tracker.md` menambahkan status integrasi (19 terintegrasi ke `integration/r1.5-baseline`, 43 belum diimplementasikan, 0 dirilis; 62 baris dan status historis tetap; F0 tetap OPEN) dan temuan R15-01..R15-07; `AGENTS.md` dan `technical_overview.md` disinkronkan dengan konfigurasi produksi R1 (S-02).
- Regresi: `npm ci` 0 (lockfile tidak berubah); Prisma generate; API 154/154; API typecheck/lint/build; root typecheck/lint; Python 4/4; frontend beku unit 3/3, Playwright utama 109/109, preview 31/31, e2e onboarding 2/2; build produksi dan demo 16/16 rute; Podman acceptance BLOCKED (tidak ada Podman) / NOT TESTED; WebKit, SMTP nyata, data produksi NOT TESTED.
- API nyata: API produksi tanpa-email (DB A) alur browser 12/12; API test console-mail (DB B) alur browser 7/7 + probe API 5/5; throttle login 429 3/3; probe kontrak 24 endpoint 109/109 (status 200/201/202/204/400/401/403/404/409/413/415/429/503/500, `X-Request-Id`); mode demo 3/3 (17 tampilan, 0 `/api/v1`); preflight OPTIONS 204 + ACAO terverifikasi; CORS/console bersih. F0 tetap OPEN: uji pembayaran hanya kompatibilitas kontrak/baseline R2, tanpa klaim integritas pembayaran; `expectedAmount`/PaymentEvent/versi keadaan/void/cicilan/kuitansi tetap DEFERRED; tidak ada endpoint baru.
- Visual/responsif/a11y: axe WCAG 2.2 AA 0 pelanggaran pada 12 rute produksi (390/1440) dan 17 tampilan demo; overflow 7 lebar + zoom 200% 0 kegagalan; spot check keyboard/focus/reduced-motion lulus; perbandingan baseline `8206dcb` vs integrasi 147 tangkapan (7 viewport, fixture tetap): 140 identik, 7 berbeda ≤18 piksel dengan delta kanal maksimum 1 (derau anti-aliasing; dibuktikan tangkapan ulang build sama), tanpa masking.
- Keamanan: 166/166 probe regresi R1 lulus pada pohon integrasi (r12 10, r13 63, r14 12, r15 26, r16 12, r17 6, r18 18, final 8, delta 11); tidak ada perubahan kode keamanan.
- Benchmark SQLite: 45/45 run (9 beban × 5) lulus correctness; SLO operasional 40/40, stress write-64 5/5 tanpa hang (p95 243,07 ms; health 148,89 ms; maks 275,16 ms), 0 baris contention; load host 0,91 saat mulai dan 2,05–2,35 selama run (median per beban 2,14–2,24); SLO tidak dilonggarkan; bukan pengganti benchmark hardware target R5.
- Dependensi: lockfile dan `apps/api-server/package.json` identik `1468caed`; audit 17 total / 7 prod (99 advisori), tanpa downgrade; REC-01..REC-06 terdokumentasi dan tidak diimplementasikan di R1.5 (PR terpisah; upgrade mayor ditunda sesuai T-04).
- Verifikasi independen Wave C **PASS** pada `integration/r1.5-baseline` @ `992959b4`: Reviewer RTBI-66 (47 cek: 39 PASS, 7 PASS_WITH_NOTE, 1 FAIL non-blocking; 0 P0/P1, 1 P2 non-blocking R66-01, 8 P3); Verifier RTBI-67 (270 record: 261 PASS, 0 FAIL, 1 BLOCKED Podman, 8 NOT TESTED; Git/docs 49/49, API 154/154, typecheck/lint/build, Python 4/4, unit 3/3, build prod/demo 16/16, audit 17/7, keamanan 166/166 + cek runtime WAL/`connection_limit=1`, benchmark 45/45 + SLO 40/40 + stress 5/5, real-API 44/44, kontrak 112/112 + `X-Request-Id` 114/114, smoke prod 11/11 + demo 6/6); Frontend & Visual Verifier RTBI-68 (PASS tanpa P0–P3; tree `917c21d7…` identik; suite 3/3, 109/109, 31/31, 2/2; build 16/16; real-API A 12/12, B 7/7, probe 6/6, C 3/3; demo 4/4; visual 203 pasang/sisi: 190/203 identik, 13 pasang hanya derau AA delta ≤1 2–41 px, 0 px delta >1, crop review, tanpa masking; axe 0; overflow 0; reflow 0; kontras 0 gagal; spot check 9/9).
- Wave D/E (dokumentasi saja di atas `992959b4`): memperbaiki temuan review R66-01..R66-09 — R66-01 perintah preview Playwright di `AGENTS.md` menjadi `npm -w @rt-billing/admin-web exec -- playwright test --config playwright.preview.config.ts` (terverifikasi `--list`: 31 tes di 2 file); R66-02 throttle per penerima email 3/jam dipisah dari batas 429 (202 seragam + suppressed); R66-03 klaim `X-Request-Id` audit a11y dikoreksi (bukti: kontrak 92/92, real-api `missingRequestIdCount: 0`, verifier 114/114); R66-04 klarifikasi 24 endpoint = 23 endpoint API inventaris frontend + `/health`, `GET /households/:id` di luar matriks (dicakup tes unit + probe P-03; wajib masuk T-06); R66-05 rentang load benchmark 0,91 saat mulai, 2,05–2,35 selama run (median 2,14–2,24), verifier 1,08–2,10, R1 C8 7,89–8,31; R66-06 wording recapture AA; R66-07 urutan middleware diselaraskan dengan `app.ts`; R66-08 ref lokal `main` stale diterima sebagai catatan; R66-09 ambang piksel triase manual dicatat. `r1.5-integration-record.md` §11 diisi hasil Wave C; `backend-remediation-final.md` T-05 menjadi **Terverifikasi** (32 keputusan: 5 Disetujui, 17 Direncanakan, 0 Selesai, 10 Terverifikasi); tracker: 19 terintegrasi dan terverifikasi pada baseline gabungan, 43 belum diimplementasikan, 0 dirilis (62 baris tetap; F0 OPEN); `AGENTS.md`/`technical_overview.md` status R1.5 diperbarui.
- Push + draft PR: `integration/r1.5-baseline` di-push ke origin (`git push -u origin integration/r1.5-baseline`; remote SHA = HEAD lokal, diverifikasi `git ls-remote origin refs/heads/integration/r1.5-baseline`); executor tidak membuka PR, tidak merge ke main, dan tidak deploy; draft PR ke main ditangani Captain.
- Batasan: F0 (P0) tetap OPEN; Podman acceptance BLOCKED; WebKit, SMTP nyata, dan data produksi NOT TESTED; Vercel/CI pada branch yang di-push belum menjadi bukti R1.5; produksi tetap NO-GO; R2–R5 belum diimplementasikan; laporan executor di luar repo.

## 2027-01-03 — G1 finalisasi konsolidasi baseline GitHub (RTBI-69)

- PR #30 (R1.5 — Integration & Baseline Consolidation) di-squash-merge ke `main` pada 2027-01-02T15:43:06Z: `main` `53a5528` → `60a29d6461c986fe0897b5b77a37c5900e2dd737` (satu commit linear, 0 merge; squash karena ruleset `Check main` mewajibkan `required_linear_history`). Tree `main` `9c24d833b119bc5d6b2951ac9b78ba492f9c2730` == tree `integration/r1.5-baseline` `d68bae54`; frontend tree `917c21d7` == `8206dcb` == `f791fb0`; tidak ada perubahan kode/schema/dependency/R2.
- CI pasca-merge: run `53319324866` (CI #73, event push, branch `main`, head `60a29d64`) completed/success 8m45s; job `verify` (`165124172446`) success 8m41s; 1 warning annotation Node.js 20 deprecation (`actions/checkout@v4`, `actions/setup-node@v4`) → backlog R5 "CI Runtime Modernization — GitHub Actions Node.js 20 Deprecation" (DEFERRED ke R5; tanpa perubahan workflow CI).
- PR sumber #25–#29 diverifikasi COVERED (source head pinned, merge commit integrasi `25591d2a`/`5eaea190`/`831611ea`/`109e68ac`/`56bc7929`, kesamaan blob/tree per domain, 0 baris nonblank `PROGRESS.md` hilang, 0 conflict marker) lalu ditutup sebagai superseded dengan komentar (bukan merge ulang; tanpa hapus branch): #25, #26, #27, #28, #29. Branch sumber dan `integration/r1.5-baseline` dipertahankan pada SHA semula. Komentar administratif ditambahkan pada PR #30.
- Verifikasi independen G1 PASS (RTBI-70 Fase 1); perubahan G1 hanya dokumentasi (branch `docs/g1-baseline-finalization`; PR draft ditangani Captain); ruleset `Check main`/`Protect main` aktif tanpa perubahan; PR #23 tetap draft/terbuka @ `997ca4c` referensi R2.
- Vercel pada `60a29d64` = failure (keterbatasan environment/blocker kesiapan produksi; bukan PASS; bukan deploy live); tidak ada deployment dipicu G1. Baseline resmi R2 = `main` `60a29d64`. Produksi tetap NO-GO; F0 (P0) tetap OPEN; R2–R5 belum diimplementasikan.
