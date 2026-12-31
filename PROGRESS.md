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
| 2026-12-31 | Pre-stabilization archive | Froze all pre-frontend-stabilization work to remote branches without touching the PR #26 visual baseline. Frontend viewport-audit fixes -> `archive/frontend-viewport-audit`; workflow doc, gallery script and backend audit (laporan.md, LAPORAN-AKHIR.md, evidence, regression test) -> `docs/handover-2026-12-31`. No backend fix, no merge, no deploy. |
| 2026-12-13 | DAN-52 Pages routing review | Operator authenticated Wrangler; runner confirmed OAuth with pages write access. Reproduced the obsolete catch-all rewrite in the exported artifact: Pages ignored it as an infinite loop while returning 404 for unknown paths. Removed the invalid rule and aligned the frontend Cloudflare README with Direct Upload. Rebuilt demo export in 12.89s: 50 files, largest 172830 bytes, generated 404.html and no stale redirects. Pages emulator returned 200 for login/dashboard/households/JS and 404 for an unknown path; Chromium login, direct navigation, reload and logout passed with 136 same-origin requests, no API calls or browser failures. Public deployment acceptance is recorded on DAN-52. |

---

## Handover 2026-12-31 — pre-frontend-stabilization archive

Work recovered to GitHub so the next frontend and backend sessions can resume without this workspace or VM.

### Branches and commits

| Ref | Content | Base |
|-----|---------|------|
| `archive/frontend-viewport-audit` — `63cedb4` | 320-1280px viewport fixes: landing, dashboard, households, ledger, `.scroll-hint` fade, `tests/viewport-overflow.spec.ts`, `tests/browser.ts` helper, viewport section here | `dfa9622` (local main) |
| `docs/handover-2026-12-31` | `docs/github-workflow.md`, `scripts/polish-gallery.mjs`, `docs/audit-backend/` evidence, this section | `dfa9622` |

Not archived, deliberately: `apps/admin-web/tsconfig.tsbuildinfo` (build artifact), `.opencode/goals/**` (agent session state), `.tmpchk/*.png` (scratch screenshots), `docs/audit-backend` raw `*.log` runs (regenerable, repo ignores `*.log`).

### Open pull requests

- #26 `feat/frontend-redesign` — approved frontend visual baseline. **Frozen; do not rebase or restyle.**
- #27 `docs/backend-handoff` — backend status and release gates.
- #23 `feat/p1-officer-workflow` — audited payment reversal and monthly billing.
- #25 `docs/payment-rules` — instalment, received date, period closing rules.
- #2 `ci/verify-main-gate` — old test PR, unrelated.

Local `main` is 16 commits behind `origin/main` (`53a5528`); the archive branches were cut from the older local HEAD on purpose, so their content is preserved but not rebased onto current `main`.

### Backend audit carried over

`docs/audit-backend/laporan.md` and `LAPORAN-AKHIR.md` hold the concurrency and authorization audit of `rt-billing-p1` @ `997ca4c`: T1 concurrent writes stall and 503, T2 ten endpoints miss role checks, T3 stale pay retry after cancel marks paid again, T4 accounts cannot be safely deactivated, T5-T7 lower severity. Test harness and the proposed regression test live beside them. No backend fix applied.

### Dependencies

No new dependencies added. Both archive branches use the existing npm workspaces lockfile; Node 24 and a local Playwright Chromium were used for the audit and viewport checks.

### Still open

- Frontend stabilization not started; `archive/frontend-viewport-audit` has not been compared against the redesigned baseline in PR #26.
- Backend findings T1-T7 untouched; the audit `patch` in `docs/audit-backend/uji-kelayakan-T1-T2-T3.patch` is unapplied.
- Local `main` still needs a fast-forward to `origin/main` in a separate, approved step.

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

- Branch convention: create dedicated branch before major code changes
- Plan file: `rt-billing-mvp.md` is the source of truth for task status
- Update this file **before every commit** with what was changed and why
